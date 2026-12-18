import { DatabaseProvider } from '../../src/drizzle/drizzle.provider';
import {
  brands,
  categories,
  products,
  productSizes,
} from '../../src/drizzle/schema';

export const BRANDS_SEED = [
  {
    id: 1,
    name: 'Nike',
    country: 'Verenigde Staten',
    website: 'https://www.nike.com',
  },
  { id: 2, name: 'Adidas', country: 'Duitsland', website: null },
  { id: 3, name: 'Lege Merk', country: null, website: null },
];

export const CATEGORIES_SEED = [
  { id: 1, name: 'Sneakers', description: 'Casual schoenen' },
  { id: 2, name: 'Laarzen', description: null },
  { id: 3, name: 'Sandalen', description: 'Voor de zomer' },
];

export const PRODUCTS_SEED = [
  {
    id: 1,
    name: 'Air Max 90',
    description: 'Iconische sneaker',
    price: 149.99,
    color: 'Wit',
    gender: 'unisex' as const,
    brandId: 1,
    categoryId: 1,
    createdAt: new Date(2026, 0, 1, 12, 0),
  },
  {
    id: 2,
    name: 'Stan Smith',
    description: null,
    price: 99.95,
    color: 'Groen',
    gender: 'men' as const,
    brandId: 2,
    categoryId: 1,
    createdAt: new Date(2026, 0, 2, 12, 0),
  },
  {
    id: 3,
    name: 'Winterlaars',
    description: 'Warm gevoerd',
    price: 120,
    color: 'Bruin',
    gender: 'women' as const,
    brandId: 2,
    categoryId: 2,
    createdAt: new Date(2026, 0, 3, 12, 0),
  },
];

export const SIZES_SEED = [
  { productId: 1, size: 42, stock: 5 },
  { productId: 1, size: 42.5, stock: 0 },
  { productId: 1, size: 43, stock: 2 },
  { productId: 2, size: 42, stock: 1 },
  { productId: 2, size: 44, stock: 3 },
  { productId: 3, size: 38, stock: 4 },
];

export async function seedCatalog(drizzle: DatabaseProvider) {
  await drizzle.insert(brands).values(BRANDS_SEED);
  await drizzle.insert(categories).values(CATEGORIES_SEED);
  await drizzle.insert(products).values(PRODUCTS_SEED);
  await drizzle.insert(productSizes).values(SIZES_SEED);
}

export async function clearCatalog(drizzle: DatabaseProvider) {
  await drizzle.delete(productSizes);
  await drizzle.delete(products);
  await drizzle.delete(categories);
  await drizzle.delete(brands);
}
