import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'nestjs-swagger-dto';
import { IsOptional, IsUrl } from 'class-validator';
import { Brand, CreateBrand } from '../types/brand';
import { ProductSummaryResponseDto } from '../product/product.dto';

export class CreateBrandRequestDto implements CreateBrand {
  @IsString({ name: 'name', minLength: 2, maxLength: 100, example: 'Nike' })
  name: string;

  @IsString({
    name: 'country',
    maxLength: 100,
    optional: true,
    example: 'Verenigde Staten',
  })
  country?: string;

  @IsString({
    name: 'website',
    maxLength: 255,
    optional: true,
    example: 'https://www.nike.com',
  })
  @IsUrl()
  @IsOptional()
  website?: string;
}

export class UpdateBrandRequestDto extends CreateBrandRequestDto {}

export class BrandResponseDto implements Brand {
  @ApiProperty({ example: 1, description: 'ID of the brand' })
  id: number;

  @ApiProperty({ example: 'Nike', description: 'Name of the brand' })
  name: string;

  @ApiProperty({
    example: 'Verenigde Staten',
    nullable: true,
    type: String,
  })
  country: string | null;

  @ApiProperty({
    example: 'https://www.nike.com',
    nullable: true,
    type: String,
  })
  website: string | null;
}

export class BrandWithCountResponseDto extends BrandResponseDto {
  @ApiProperty({
    example: 4,
    description: 'Number of products of this brand',
  })
  productCount: number;
}

export class BrandListResponseDto {
  @ApiProperty({ type: () => [BrandWithCountResponseDto] })
  items: BrandWithCountResponseDto[];
}

export class BrandDetailResponseDto extends BrandResponseDto {
  @ApiProperty({ type: () => [ProductSummaryResponseDto] })
  products: ProductSummaryResponseDto[];
}
