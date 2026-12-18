import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  gte,
  like,
  lte,
  SQL,
  sql,
} from 'drizzle-orm';
import {
  type DatabaseProvider,
  InjectDrizzle,
} from '../drizzle/drizzle.provider';
import {
  brands,
  categories,
  orderItems,
  products,
  productSizes,
} from '../drizzle/schema';
import { ImageService } from '../image/image.service';
import {
  CreateProductRequestDto,
  ProductDetailResponseDto,
  ProductListResponseDto,
  ProductQueryDto,
  ProductSizeRequestDto,
  UpdateProductRequestDto,
} from './product.dto';

@Injectable()
export class ProductService {
  constructor(
    @InjectDrizzle()
    private readonly db: DatabaseProvider,
    private readonly imageService: ImageService,
  ) {}

  async getAll({
    page = 1,
    pageSize = 10,
    search,
    brandId,
    categoryId,
    gender,
    minPrice,
    maxPrice,
    size,
  }: ProductQueryDto): Promise<ProductListResponseDto> {
    const conditions: SQL[] = [];

    if (search) conditions.push(like(products.name, `%${search}%`));
    if (brandId) conditions.push(eq(products.brandId, brandId));
    if (categoryId) conditions.push(eq(products.categoryId, categoryId));
    if (gender) conditions.push(eq(products.gender, gender));
    if (minPrice !== undefined) conditions.push(gte(products.price, minPrice));
    if (maxPrice !== undefined) conditions.push(lte(products.price, maxPrice));

    if (size !== undefined) {
      conditions.push(
        exists(
          this.db
            .select({ one: productSizes.productId })
            .from(productSizes)
            .where(
              and(
                eq(productSizes.productId, products.id),
                eq(productSizes.size, size),
                gt(productSizes.stock, 0),
              ),
            ),
        ),
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const countQuery = this.db
      .select({ total: count() })
      .from(products)
      .where(where);

    const dataQuery = this.db
      .select({
        id: products.id,
        name: products.name,
        price: products.price,
        color: products.color,
        gender: products.gender,
        imageUrl: products.imageUrl,
        brand: { id: brands.id, name: brands.name },
        category: { id: categories.id, name: categories.name },
        totalStock: sql<string>`coalesce(sum(${productSizes.stock}), 0)`,
      })
      .from(products)
      .innerJoin(brands, eq(brands.id, products.brandId))
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .leftJoin(productSizes, eq(productSizes.productId, products.id))
      .where(where)
      .groupBy(products.id, brands.id, categories.id)
      .orderBy(desc(products.createdAt), asc(products.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const [[{ total }], rows] = await Promise.all([countQuery, dataQuery]);

    return {
      items: rows.map((row) => ({
        ...row,
        price: Number(row.price),
        totalStock: Number(row.totalStock),
      })),
      page,
      pageSize,
      total,
    };
  }

  async getById(id: number): Promise<ProductDetailResponseDto> {
    const product = await this.db.query.products.findFirst({
      where: eq(products.id, id),
      columns: { brandId: false, categoryId: false },
      with: {
        brand: { columns: { id: true, name: true } },
        category: { columns: { id: true, name: true } },
        sizes: {
          columns: { size: true, stock: true },
          orderBy: asc(productSizes.size),
        },
      },
    });

    if (!product) {
      throw new NotFoundException('No product with this id exists');
    }

    const totalStock = product.sizes.reduce((sum, { stock }) => sum + stock, 0);

    return { ...product, totalStock, inStock: totalStock > 0 };
  }

  async create({
    sizes,
    ...data
  }: CreateProductRequestDto): Promise<ProductDetailResponseDto> {
    this.assertValidSizes(sizes);
    await this.assertReferencesExist(data.brandId, data.categoryId);

    const productId = await this.db.transaction(async (tx) => {
      const [{ id }] = await tx.insert(products).values(data).$returningId();

      await tx
        .insert(productSizes)
        .values(sizes.map((size) => ({ ...size, productId: id })));

      return id;
    });

    return this.getById(productId);
  }

  async update(
    id: number,
    { sizes, ...data }: UpdateProductRequestDto,
  ): Promise<ProductDetailResponseDto> {
    await this.assertExists(id);
    this.assertValidSizes(sizes);
    await this.assertReferencesExist(data.brandId, data.categoryId);

    await this.db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({ ...data, description: data.description ?? null })
        .where(eq(products.id, id));

      await tx.delete(productSizes).where(eq(productSizes.productId, id));
      await tx
        .insert(productSizes)
        .values(sizes.map((size) => ({ ...size, productId: id })));
    });

    return this.getById(id);
  }

  async delete(id: number): Promise<void> {
    const product = await this.assertExists(id);

    const [{ orderCount }] = await this.db
      .select({ orderCount: count() })
      .from(orderItems)
      .where(eq(orderItems.productId, id));

    if (orderCount > 0) {
      throw new ConflictException(
        'This product has been ordered and cannot be deleted',
      );
    }

    await this.db.delete(products).where(eq(products.id, id));
    await this.imageService.deleteImage(product.imageUrl);
  }

  async setImage(
    id: number,
    file: Express.Multer.File | undefined,
  ): Promise<ProductDetailResponseDto> {
    if (!file) {
      throw new BadRequestException('An image file is required');
    }

    const product = await this.assertExists(id);

    if (!(await this.imageService.isValidImage(file.buffer))) {
      throw new BadRequestException(
        'The uploaded file is not a valid JPEG, PNG or WebP image',
      );
    }

    const imageUrl = await this.imageService.saveProductImage(id, file.buffer);
    await this.db.update(products).set({ imageUrl }).where(eq(products.id, id));
    await this.imageService.deleteImage(product.imageUrl);

    return this.getById(id);
  }

  async removeImage(id: number): Promise<void> {
    const product = await this.assertExists(id);

    if (!product.imageUrl) {
      throw new NotFoundException('This product has no image');
    }

    await this.db
      .update(products)
      .set({ imageUrl: null })
      .where(eq(products.id, id));
    await this.imageService.deleteImage(product.imageUrl);
  }

  private async assertExists(id: number) {
    const product = await this.db.query.products.findFirst({
      columns: { id: true, imageUrl: true },
      where: eq(products.id, id),
    });

    if (!product) {
      throw new NotFoundException('No product with this id exists');
    }

    return product;
  }

  private assertValidSizes(sizes: ProductSizeRequestDto[]): void {
    const invalid = sizes.filter(({ size }) => !Number.isInteger(size * 2));

    if (invalid.length > 0) {
      throw new BadRequestException(
        `Only whole or half sizes are allowed, got: ${invalid
          .map(({ size }) => size)
          .join(', ')}`,
      );
    }
  }

  private async assertReferencesExist(
    brandId: number,
    categoryId: number,
  ): Promise<void> {
    const [brand, category] = await Promise.all([
      this.db.query.brands.findFirst({
        columns: { id: true },
        where: eq(brands.id, brandId),
      }),
      this.db.query.categories.findFirst({
        columns: { id: true },
        where: eq(categories.id, categoryId),
      }),
    ]);

    if (!brand) throw new NotFoundException('No brand with this id exists');
    if (!category) {
      throw new NotFoundException('No category with this id exists');
    }
  }
}
