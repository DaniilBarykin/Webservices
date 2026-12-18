import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsOptional } from 'class-validator';
import { IsEnum, IsNested, IsNumber, IsString } from 'nestjs-swagger-dto';
import { PaginationQuery } from '../common/common.dto';
import { GENDERS } from '../drizzle/schema';
import { CreateProduct, Product } from '../types/product';

export type Gender = (typeof GENDERS)[number];

export class ProductSizeRequestDto {
  @IsNumber({
    name: 'size',
    min: 15,
    max: 55,
    example: 42.5,
    description: 'EU shoe size, whole or half sizes',
  })
  size: number;

  @IsNumber({ name: 'stock', min: 0, max: 9999, type: 'integer', example: 10 })
  stock: number;
}

export class CreateProductRequestDto implements Omit<
  CreateProduct,
  'imageUrl' | 'createdAt'
> {
  @IsString({
    name: 'name',
    minLength: 2,
    maxLength: 255,
    example: 'Air Max 90',
  })
  name: string;

  @IsString({
    name: 'description',
    maxLength: 2000,
    optional: true,
    example: 'Iconische sneaker met zichtbare Air-demping',
  })
  description?: string;

  @IsNumber({ name: 'price', min: 0.01, max: 10000, example: 149.99 })
  price: number;

  @IsString({ name: 'color', minLength: 2, maxLength: 50, example: 'Wit' })
  color: string;

  @IsEnum({ name: 'gender', enum: { Gender: [...GENDERS] } })
  gender: Gender;

  @IsNumber({ name: 'brandId', min: 1, type: 'integer', example: 1 })
  brandId: number;

  @IsNumber({ name: 'categoryId', min: 1, type: 'integer', example: 1 })
  categoryId: number;

  @IsNested({
    name: 'sizes',
    type: ProductSizeRequestDto,
    isArray: { minLength: 1, maxLength: 40 },
  })
  @ArrayUnique((item: ProductSizeRequestDto) => item.size, {
    message: 'every size can only be listed once',
  })
  sizes: ProductSizeRequestDto[];
}

export class UpdateProductRequestDto extends CreateProductRequestDto {}

export class ProductQueryDto extends PaginationQuery {
  @IsOptional()
  @ApiPropertyOptional()
  @IsString({
    name: 'search',
    description: 'Part of the product name',
    example: 'air',
  })
  search?: string;

  @IsOptional()
  @ApiPropertyOptional()
  @IsNumber({ name: 'brandId', min: 1, type: 'integer' })
  @Type(() => Number)
  brandId?: number;

  @IsOptional()
  @ApiPropertyOptional()
  @IsNumber({ name: 'categoryId', min: 1, type: 'integer' })
  @Type(() => Number)
  categoryId?: number;

  @IsOptional()
  @ApiPropertyOptional()
  @IsEnum({ name: 'gender', enum: { Gender: [...GENDERS] } })
  gender?: Gender;

  @IsOptional()
  @ApiPropertyOptional()
  @IsNumber({ name: 'minPrice', min: 0 })
  @Type(() => Number)
  minPrice?: number;

  @IsOptional()
  @ApiPropertyOptional()
  @IsNumber({ name: 'maxPrice', min: 0 })
  @Type(() => Number)
  maxPrice?: number;

  @IsOptional()
  @ApiPropertyOptional()
  @IsNumber({
    name: 'size',
    min: 15,
    max: 55,
    description: 'Only products that are in stock in this size',
  })
  @Type(() => Number)
  size?: number;
}

export class ProductSummaryResponseDto implements Pick<
  Product,
  'id' | 'name' | 'price' | 'color' | 'imageUrl'
> {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Air Max 90' })
  name: string;

  @ApiProperty({ example: 149.99 })
  price: number;

  @ApiProperty({ example: 'Wit' })
  color: string;

  @ApiProperty({
    example:
      '/api/uploads/products/product-1-0b7c4c1e-5b8e-4a3e-9d1a-2f3c4d5e6f70.webp',
    nullable: true,
    type: String,
  })
  imageUrl: string | null;
}

export class ProductBrandResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Nike' })
  name: string;
}

export class ProductCategoryResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Sneakers' })
  name: string;
}

export class ProductListItemResponseDto extends ProductSummaryResponseDto {
  @ApiProperty({ enum: GENDERS, example: 'unisex' })
  gender: Gender;

  @ApiProperty({ type: () => ProductBrandResponseDto })
  brand: ProductBrandResponseDto;

  @ApiProperty({ type: () => ProductCategoryResponseDto })
  category: ProductCategoryResponseDto;

  @ApiProperty({ example: 25, description: 'Total stock over all sizes' })
  totalStock: number;
}

export class ProductListResponseDto {
  @ApiProperty({ type: () => [ProductListItemResponseDto] })
  items: ProductListItemResponseDto[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  pageSize: number;

  @ApiProperty({ example: 25 })
  total: number;
}

export class ProductSizeResponseDto {
  @ApiProperty({ example: 42.5 })
  size: number;

  @ApiProperty({ example: 10 })
  stock: number;
}

export class ProductDetailResponseDto extends ProductListItemResponseDto {
  @ApiProperty({ nullable: true, type: String })
  description: string | null;

  @ApiProperty({ type: 'string', format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ example: true })
  inStock: boolean;

  @ApiProperty({ type: () => [ProductSizeResponseDto] })
  sizes: ProductSizeResponseDto[];
}
