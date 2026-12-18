import { orders } from '../drizzle/schema';

export type Order = typeof orders.$inferSelect;
export type CreateOrder = typeof orders.$inferInsert;
