import { categories } from '../drizzle/schema';

export type Category = typeof categories.$inferSelect;
export type CreateCategory = typeof categories.$inferInsert;
