import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsOptional } from 'class-validator';
import { IsEnum, IsNested, IsNumber, IsString } from 'nestjs-swagger-dto';
import { PaginationQuery } from '../common/common.dto';
import { ORDER_STATUSES } from '../drizzle/schema';
import { ProductSummaryResponseDto } from '../product/product.dto';
import { Order } from '../types/order';

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export class OrderItemRequestDto {
  @IsNumber({ name: 'productId', min: 1, type: 'integer', example: 1 })
  productId: number;

  @IsNumber({ name: 'size', min: 15, max: 55, example: 42 })
  size: number;

  @IsNumber({ name: 'quantity', min: 1, max: 10, type: 'integer', example: 1 })
  quantity: number;
}

export class CreateOrderRequestDto {
  @IsString({
    name: 'shippingAddress',
    minLength: 10,
    maxLength: 500,
    example: 'Valentin Vaerwyckweg 1, 9000 Gent',
  })
  shippingAddress: string;

  @IsNested({
    name: 'items',
    type: OrderItemRequestDto,
    isArray: { minLength: 1, maxLength: 20 },
  })
  @ArrayUnique(
    (item: OrderItemRequestDto) => `${item.productId}-${item.size}`,
    { message: 'every product/size combination can only be listed once' },
  )
  items: OrderItemRequestDto[];
}

export class UpdateOrderRequestDto {
  @IsString({
    name: 'shippingAddress',
    minLength: 10,
    maxLength: 500,
    example: 'Schoonmeersstraat 52, 9000 Gent',
  })
  shippingAddress: string;
}

export class UpdateOrderStatusRequestDto {
  @IsEnum({ name: 'status', enum: { OrderStatus: [...ORDER_STATUSES] } })
  status: OrderStatus;
}

export class OrderQueryDto extends PaginationQuery {
  @IsOptional()
  @ApiPropertyOptional()
  @IsEnum({ name: 'status', enum: { OrderStatus: [...ORDER_STATUSES] } })
  status?: OrderStatus;
}

export class OrderCustomerResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Daniil' })
  name: string;
}

export class OrderSummaryResponseDto implements Omit<Order, 'userId'> {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ enum: ORDER_STATUSES, example: 'pending' })
  status: OrderStatus;

  @ApiProperty({ example: 'Valentin Vaerwyckweg 1, 9000 Gent' })
  shippingAddress: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: () => OrderCustomerResponseDto })
  customer: OrderCustomerResponseDto;

  @ApiProperty({ example: 2, description: 'Total number of pairs' })
  itemCount: number;

  @ApiProperty({ example: 299.98 })
  totalPrice: number;
}

export class OrderListResponseDto {
  @ApiProperty({ type: () => [OrderSummaryResponseDto] })
  items: OrderSummaryResponseDto[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  pageSize: number;

  @ApiProperty({ example: 3 })
  total: number;
}

export class OrderItemResponseDto {
  @ApiProperty({ type: () => ProductSummaryResponseDto })
  product: ProductSummaryResponseDto;

  @ApiProperty({ example: 42 })
  size: number;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 149.99, description: 'Price at time of ordering' })
  unitPrice: number;

  @ApiProperty({ example: 149.99 })
  subtotal: number;
}

export class OrderDetailResponseDto extends OrderSummaryResponseDto {
  @ApiProperty({ type: () => [OrderItemResponseDto] })
  items: OrderItemResponseDto[];
}
