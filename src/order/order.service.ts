import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gte, SQL, sql } from 'drizzle-orm';
import {
  type DatabaseProvider,
  InjectDrizzle,
} from '../drizzle/drizzle.provider';
import {
  orderItems,
  orders,
  products,
  productSizes,
  users,
} from '../drizzle/schema';
import { Role, type Session } from '../types/auth';
import {
  CreateOrderRequestDto,
  OrderDetailResponseDto,
  OrderListResponseDto,
  OrderQueryDto,
  OrderStatus,
  UpdateOrderRequestDto,
} from './order.dto';

type Transaction = Parameters<
  Parameters<DatabaseProvider['transaction']>[0]
>[0];

export const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const toPrice = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class OrderService {
  constructor(
    @InjectDrizzle()
    private readonly db: DatabaseProvider,
  ) {}

  async getAll(
    { id: userId, roles }: Session,
    { page = 1, pageSize = 10, status }: OrderQueryDto,
    onlyUserId?: number,
  ): Promise<OrderListResponseDto> {
    const conditions: SQL[] = [];

    if (!roles.includes(Role.ADMIN)) conditions.push(eq(orders.userId, userId));
    if (onlyUserId) conditions.push(eq(orders.userId, onlyUserId));
    if (status) conditions.push(eq(orders.status, status));

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const countQuery = this.db
      .select({ total: count() })
      .from(orders)
      .where(where);

    const dataQuery = this.db
      .select({
        id: orders.id,
        status: orders.status,
        shippingAddress: orders.shippingAddress,
        createdAt: orders.createdAt,
        customer: { id: users.id, name: users.name },
        itemCount: sql<string>`coalesce(sum(${orderItems.quantity}), 0)`,
        totalPrice: sql<string>`coalesce(sum(${orderItems.quantity} * ${orderItems.unitPrice}), 0)`,
      })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(where)
      .groupBy(orders.id, users.id)
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [[{ total }], rows] = await Promise.all([countQuery, dataQuery]);

    return {
      items: rows.map((row) => ({
        ...row,
        itemCount: Number(row.itemCount),
        totalPrice: toPrice(Number(row.totalPrice)),
      })),
      page,
      pageSize,
      total,
    };
  }

  async getById(user: Session, id: number): Promise<OrderDetailResponseDto> {
    const order = await this.db.query.orders.findFirst({
      where: this.accessCondition(user, id),
      columns: { userId: false },
      with: {
        user: { columns: { id: true, name: true } },
        items: {
          columns: { size: true, quantity: true, unitPrice: true },
          with: {
            product: {
              columns: {
                id: true,
                name: true,
                price: true,
                color: true,
                imageUrl: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('No order with this id exists');
    }

    const { user: customer, items, ...rest } = order;

    const itemList = items.map((item) => ({
      ...item,
      subtotal: toPrice(item.quantity * item.unitPrice),
    }));

    return {
      ...rest,
      customer,
      items: itemList,
      itemCount: itemList.reduce((sum, { quantity }) => sum + quantity, 0),
      totalPrice: toPrice(
        itemList.reduce((sum, { subtotal }) => sum + subtotal, 0),
      ),
    };
  }

  async create(
    user: Session,
    { shippingAddress, items }: CreateOrderRequestDto,
  ): Promise<OrderDetailResponseDto> {
    const orderId = await this.db.transaction(async (tx) => {
      const lines: (typeof orderItems.$inferInsert)[] = [];

      for (const { productId, size, quantity } of items) {
        const product = await tx.query.products.findFirst({
          columns: { id: true, price: true },
          where: eq(products.id, productId),
        });

        if (!product) {
          throw new NotFoundException(`No product with id ${productId} exists`);
        }

        const [result] = await tx
          .update(productSizes)
          .set({ stock: sql`${productSizes.stock} - ${quantity}` })
          .where(
            and(
              eq(productSizes.productId, productId),
              eq(productSizes.size, size),
              gte(productSizes.stock, quantity),
            ),
          );

        if (result.affectedRows === 0) {
          await this.throwStockError(tx, productId, size);
        }

        lines.push({
          orderId: 0,
          productId,
          size,
          quantity,
          unitPrice: product.price,
        });
      }

      const [{ id }] = await tx
        .insert(orders)
        .values({ shippingAddress, userId: user.id })
        .$returningId();

      await tx
        .insert(orderItems)
        .values(lines.map((line) => ({ ...line, orderId: id })));

      return id;
    });

    return this.getById(user, orderId);
  }

  async update(
    user: Session,
    id: number,
    { shippingAddress }: UpdateOrderRequestDto,
  ): Promise<OrderDetailResponseDto> {
    const order = await this.getById(user, id);

    if (order.status !== 'pending') {
      throw new ConflictException(
        'The shipping address can only be changed while the order is pending',
      );
    }

    await this.db
      .update(orders)
      .set({ shippingAddress })
      .where(eq(orders.id, id));

    return this.getById(user, id);
  }

  async updateStatus(
    user: Session,
    id: number,
    newStatus: OrderStatus,
  ): Promise<OrderDetailResponseDto> {
    const order = await this.getById(user, id);
    const isAdmin = user.roles.includes(Role.ADMIN);

    if (!isAdmin && newStatus !== 'cancelled') {
      throw new ForbiddenException('You can only cancel your own orders');
    }

    if (!STATUS_TRANSITIONS[order.status].includes(newStatus)) {
      throw new ConflictException(
        `Cannot change order status from '${order.status}' to '${newStatus}'`,
      );
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: newStatus })
        .where(eq(orders.id, id));

      if (newStatus === 'cancelled') {
        await this.restoreStock(tx, id);
      }
    });

    return this.getById(user, id);
  }

  async delete(user: Session, id: number): Promise<void> {
    const order = await this.getById(user, id);

    await this.db.transaction(async (tx) => {
      if (order.status === 'pending') {
        await this.restoreStock(tx, id);
      }
      await tx.delete(orders).where(eq(orders.id, id));
    });
  }

  private accessCondition({ id: userId, roles }: Session, orderId: number) {
    return roles.includes(Role.ADMIN)
      ? eq(orders.id, orderId)
      : and(eq(orders.id, orderId), eq(orders.userId, userId));
  }

  private async restoreStock(tx: Transaction, orderId: number) {
    const lines = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    for (const { productId, size, quantity } of lines) {
      await tx
        .update(productSizes)
        .set({ stock: sql`${productSizes.stock} + ${quantity}` })
        .where(
          and(
            eq(productSizes.productId, productId),
            eq(productSizes.size, size),
          ),
        );
    }
  }

  private async throwStockError(
    tx: Transaction,
    productId: number,
    size: number,
  ): Promise<never> {
    const sizeRow = await tx.query.productSizes.findFirst({
      where: and(
        eq(productSizes.productId, productId),
        eq(productSizes.size, size),
      ),
    });

    if (!sizeRow) {
      throw new NotFoundException(
        `Product ${productId} is not available in size ${size}`,
      );
    }

    throw new ConflictException(
      `Insufficient stock for product ${productId} in size ${size} (only ${sizeRow.stock} left)`,
    );
  }
}
