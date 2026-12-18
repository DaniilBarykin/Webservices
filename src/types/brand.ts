import { brands } from '../drizzle/schema';

export type Brand = typeof brands.$inferSelect;
export type CreateBrand = typeof brands.$inferInsert;
