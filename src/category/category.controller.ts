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
  CategoryDetailResponseDto,
  CategoryListResponseDto,
  CreateCategoryRequestDto,
  UpdateCategoryRequestDto,
} from './category.dto';
import { CategoryService } from './category.service';

@ApiTags('Categories')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - you need to be signed in',
})
@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @ApiOkResponse({
    description: 'Get all categories with their number of products',
    type: CategoryListResponseDto,
  })
  @Get()
  async getAllCategories(): Promise<CategoryListResponseDto> {
    return this.categoryService.getAll();
  }

  @ApiOkResponse({
    description: 'Get a category with its products',
    type: CategoryDetailResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @Get(':id')
  async getCategoryById(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<CategoryDetailResponseDto> {
    return this.categoryService.getById(id);
  }

  @ApiCreatedResponse({
    description: 'Create a category (admin only)',
    type: CategoryDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiForbiddenResponse({ description: 'Only admins can create categories' })
  @ApiConflictResponse({ description: 'Category name already exists' })
  @Post()
  @Roles(Role.ADMIN)
  async createCategory(
    @Body() dto: CreateCategoryRequestDto,
  ): Promise<CategoryDetailResponseDto> {
    return this.categoryService.create(dto);
  }

  @ApiOkResponse({
    description: 'Update a category (admin only)',
    type: CategoryDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiForbiddenResponse({ description: 'Only admins can update categories' })
  @Put(':id')
  @Roles(Role.ADMIN)
  async updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryRequestDto,
  ): Promise<CategoryDetailResponseDto> {
    return this.categoryService.update(id, dto);
  }

  @ApiNoContentResponse({ description: 'Delete a category (admin only)' })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiConflictResponse({ description: 'Category still contains products' })
  @ApiForbiddenResponse({ description: 'Only admins can delete categories' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.ADMIN)
  async deleteCategory(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.categoryService.delete(id);
  }
}
