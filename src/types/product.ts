import { products } from '../drizzle/schema';

export type Product = typeof products.$inferSelect;
export type CreateProduct = typeof products.$inferInsert;
