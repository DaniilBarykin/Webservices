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
  BrandDetailResponseDto,
  BrandListResponseDto,
  CreateBrandRequestDto,
  UpdateBrandRequestDto,
} from './brand.dto';
import { BrandService } from './brand.service';

@ApiTags('Brands')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - you need to be signed in',
})
@Controller('brands')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @ApiOkResponse({
    description: 'Get all brands with their number of products',
    type: BrandListResponseDto,
  })
  @Get()
  async getAllBrands(): Promise<BrandListResponseDto> {
    return this.brandService.getAll();
  }

  @ApiOkResponse({
    description: 'Get a brand with its products',
    type: BrandDetailResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Brand not found' })
  @Get(':id')
  async getBrandById(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<BrandDetailResponseDto> {
    return this.brandService.getById(id);
  }

  @ApiCreatedResponse({
    description: 'Create a brand (admin only)',
    type: BrandDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiForbiddenResponse({ description: 'Only admins can create brands' })
  @ApiConflictResponse({ description: 'Brand name already exists' })
  @Post()
  @Roles(Role.ADMIN)
  async createBrand(
    @Body() dto: CreateBrandRequestDto,
  ): Promise<BrandDetailResponseDto> {
    return this.brandService.create(dto);
  }

  @ApiOkResponse({
    description: 'Update a brand (admin only)',
    type: BrandDetailResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Brand not found' })
  @ApiForbiddenResponse({ description: 'Only admins can update brands' })
  @Put(':id')
  @Roles(Role.ADMIN)
  async updateBrand(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBrandRequestDto,
  ): Promise<BrandDetailResponseDto> {
    return this.brandService.update(id, dto);
  }

  @ApiNoContentResponse({ description: 'Delete a brand (admin only)' })
  @ApiNotFoundResponse({ description: 'Brand not found' })
  @ApiConflictResponse({ description: 'Brand still has products' })
  @ApiForbiddenResponse({ description: 'Only admins can delete brands' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.ADMIN)
  async deleteBrand(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.brandService.delete(id);
  }
}
