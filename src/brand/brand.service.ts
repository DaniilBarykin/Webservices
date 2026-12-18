import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, count, eq, getTableColumns } from 'drizzle-orm';
import {
  type DatabaseProvider,
  InjectDrizzle,
} from '../drizzle/drizzle.provider';
import { brands, products } from '../drizzle/schema';
import {
  BrandDetailResponseDto,
  BrandListResponseDto,
  CreateBrandRequestDto,
  UpdateBrandRequestDto,
} from './brand.dto';

@Injectable()
export class BrandService {
  constructor(
    @InjectDrizzle()
    private readonly db: DatabaseProvider,
  ) {}

  async getAll(): Promise<BrandListResponseDto> {
    const items = await this.db
      .select({
        ...getTableColumns(brands),
        productCount: count(products.id),
      })
      .from(brands)
      .leftJoin(products, eq(products.brandId, brands.id))
      .groupBy(brands.id)
      .orderBy(asc(brands.name));

    return { items };
  }

  async getById(id: number): Promise<BrandDetailResponseDto> {
    const brand = await this.db.query.brands.findFirst({
      where: eq(brands.id, id),
      with: {
        products: {
          columns: {
            id: true,
            name: true,
            price: true,
            color: true,
            imageUrl: true,
          },
          orderBy: asc(products.name),
        },
      },
    });

    if (!brand) {
      throw new NotFoundException('No brand with this id exists');
    }

    return brand;
  }

  async create(dto: CreateBrandRequestDto): Promise<BrandDetailResponseDto> {
    const [newBrand] = await this.db.insert(brands).values(dto).$returningId();

    return this.getById(newBrand.id);
  }

  async update(
    id: number,
    changes: UpdateBrandRequestDto,
  ): Promise<BrandDetailResponseDto> {
    await this.assertExists(id);
    await this.db
      .update(brands)
      .set({
        ...changes,
        country: changes.country ?? null,
        website: changes.website ?? null,
      })
      .where(eq(brands.id, id));

    return this.getById(id);
  }

  async delete(id: number): Promise<void> {
    await this.assertExists(id);

    const [{ productCount }] = await this.db
      .select({ productCount: count() })
      .from(products)
      .where(eq(products.brandId, id));

    if (productCount > 0) {
      throw new ConflictException(
        'This brand still has products and cannot be deleted',
      );
    }

    await this.db.delete(brands).where(eq(brands.id, id));
  }

  private async assertExists(id: number): Promise<void> {
    const brand = await this.db.query.brands.findFirst({
      columns: { id: true },
      where: eq(brands.id, id),
    });

    if (!brand) {
      throw new NotFoundException('No brand with this id exists');
    }
  }
}
