import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'nestjs-swagger-dto';
import { Category, CreateCategory } from '../types/category';
import { ProductSummaryResponseDto } from '../product/product.dto';

export class CreateCategoryRequestDto implements CreateCategory {
  @IsString({ name: 'name', minLength: 2, maxLength: 100, example: 'Sneakers' })
  name: string;

  @IsString({
    name: 'description',
    maxLength: 500,
    optional: true,
    example: 'Casual schoenen voor elke dag',
  })
  description?: string;
}

export class UpdateCategoryRequestDto extends CreateCategoryRequestDto {}

export class CategoryResponseDto implements Category {
  @ApiProperty({ example: 1, description: 'ID of the category' })
  id: number;

  @ApiProperty({ example: 'Sneakers', description: 'Name of the category' })
  name: string;

  @ApiProperty({
    example: 'Casual schoenen voor elke dag',
    description: 'Short description of the category',
    nullable: true,
    type: String,
  })
  description: string | null;
}

export class CategoryWithCountResponseDto extends CategoryResponseDto {
  @ApiProperty({
    example: 4,
    description: 'Number of products in this category',
  })
  productCount: number;
}

export class CategoryListResponseDto {
  @ApiProperty({ type: () => [CategoryWithCountResponseDto] })
  items: CategoryWithCountResponseDto[];
}

export class CategoryDetailResponseDto extends CategoryResponseDto {
  @ApiProperty({ type: () => [ProductSummaryResponseDto] })
  products: ProductSummaryResponseDto[];
}
