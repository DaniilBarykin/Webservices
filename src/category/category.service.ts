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
import { categories, products } from '../drizzle/schema';
import {
  CategoryDetailResponseDto,
  CategoryListResponseDto,
  CreateCategoryRequestDto,
  UpdateCategoryRequestDto,
} from './category.dto';

@Injectable()
export class CategoryService {
  constructor(
    @InjectDrizzle()
    private readonly db: DatabaseProvider,
  ) {}

  async getAll(): Promise<CategoryListResponseDto> {
    const items = await this.db
      .select({
        ...getTableColumns(categories),
        productCount: count(products.id),
      })
      .from(categories)
      .leftJoin(products, eq(products.categoryId, categories.id))
      .groupBy(categories.id)
      .orderBy(asc(categories.name));

    return { items };
  }

  async getById(id: number): Promise<CategoryDetailResponseDto> {
    const category = await this.db.query.categories.findFirst({
      where: eq(categories.id, id),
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

    if (!category) {
      throw new NotFoundException('No category with this id exists');
    }

    return category;
  }

  async create(
    dto: CreateCategoryRequestDto,
  ): Promise<CategoryDetailResponseDto> {
    const [newCategory] = await this.db
      .insert(categories)
      .values(dto)
      .$returningId();

    return this.getById(newCategory.id);
  }

  async update(
    id: number,
    changes: UpdateCategoryRequestDto,
  ): Promise<CategoryDetailResponseDto> {
    await this.assertExists(id);
    await this.db
      .update(categories)
      .set({ ...changes, description: changes.description ?? null })
      .where(eq(categories.id, id));

    return this.getById(id);
  }

  async delete(id: number): Promise<void> {
    await this.assertExists(id);

    const [{ productCount }] = await this.db
      .select({ productCount: count() })
      .from(products)
      .where(eq(products.categoryId, id));

    if (productCount > 0) {
      throw new ConflictException(
        'This category still contains products and cannot be deleted',
      );
    }

    await this.db.delete(categories).where(eq(categories.id, id));
  }

  private async assertExists(id: number): Promise<void> {
    const category = await this.db.query.categories.findFirst({
      columns: { id: true },
      where: eq(categories.id, id),
    });

    if (!category) {
      throw new NotFoundException('No category with this id exists');
    }
  }
}
