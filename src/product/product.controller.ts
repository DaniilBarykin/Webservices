import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../types/auth';
import {
  CreateProductRequestDto,
  ProductDetailResponseDto,
  ProductListResponseDto,
  ProductQueryDto,
  UpdateProductRequestDto,
} from './product.dto';
import { ProductService } from './product.service';

@ApiTags('Products')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - you need to be signed in',
})
@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @ApiOkResponse({
    description: 'Get a paginated, filterable list of products',
    type: ProductListResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  @Get()
  async getAllProducts(
    @Query() query: ProductQueryDto,
  ): Promise<ProductListResponseDto> {
    return this.productService.getAll(query);
  }

  @ApiOkResponse({
    description: 'Get a product with brand, category and stock per size',
    type: ProductDetailResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @Get(':id')
  async getProductById(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ProductDetailResponseDto> {
    return this.productService.getById(id);
  }

  @ApiCreatedResponse({
    description: 'Create a product with its sizes (admin only)',
    type: ProductDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Brand or category not found' })
  @ApiForbiddenResponse({ description: 'Only admins can create products' })
  @Post()
  @Roles(Role.ADMIN)
  async createProduct(
    @Body() dto: CreateProductRequestDto,
  ): Promise<ProductDetailResponseDto> {
    return this.productService.create(dto);
  }

  @ApiOkResponse({
    description: 'Update a product and replace its sizes (admin only)',
    type: ProductDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Product, brand or category not found' })
  @ApiForbiddenResponse({ description: 'Only admins can update products' })
  @Put(':id')
  @Roles(Role.ADMIN)
  async updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductRequestDto,
  ): Promise<ProductDetailResponseDto> {
    return this.productService.update(id, dto);
  }

  @ApiNoContentResponse({ description: 'Delete a product (admin only)' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Product has already been ordered' })
  @ApiForbiddenResponse({ description: 'Only admins can delete products' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.ADMIN)
  async deleteProduct(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.productService.delete(id);
  }
}
