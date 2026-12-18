import {
  int,
  mysqlTable,
  varchar,
  smallint,
  decimal,
  primaryKey,
  datetime,
  json,
  mysqlEnum,
} from 'drizzle-orm/mysql-core';
import { relations, sql } from 'drizzle-orm';

export const GENDERS = ['men', 'women', 'unisex'] as const;
export const ORDER_STATUSES = [
  'pending',
  'shipped',
  'delivered',
  'cancelled',
] as const;

export const users = mysqlTable('users', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 })
    .notNull()
    .unique('idx_user_email_unique'),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  roles: json('roles').notNull(),
});

export const brands = mysqlTable('brands', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 100 })
    .notNull()
    .unique('idx_brand_name_unique'),
  country: varchar('country', { length: 100 }),
  website: varchar('website', { length: 255 }),
});

export const categories = mysqlTable('categories', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 100 })
    .notNull()
    .unique('idx_category_name_unique'),
  description: varchar('description', { length: 500 }),
});

export const products = mysqlTable('products', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 255 }).notNull(),
  description: varchar('description', { length: 2000 }),
  price: decimal('price', {
    precision: 10,
    scale: 2,
    mode: 'number',
  }).notNull(),
  color: varchar('color', { length: 50 }).notNull(),
  gender: mysqlEnum('gender', GENDERS).notNull(),
  imageUrl: varchar('image_url', { length: 255 }),
  createdAt: datetime('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  brandId: int('brand_id', { unsigned: true })
    .references(() => brands.id, { onDelete: 'restrict' })
    .notNull(),
  categoryId: int('category_id', { unsigned: true })
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
});

export const productSizes = mysqlTable(
  'product_sizes',
  {
    productId: int('product_id', { unsigned: true })
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    size: decimal('size', { precision: 3, scale: 1, mode: 'number' }).notNull(),
    stock: smallint('stock', { unsigned: true }).notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.productId, table.size] })],
);

export const orders = mysqlTable('orders', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  status: mysqlEnum('status', ORDER_STATUSES).notNull().default('pending'),
  shippingAddress: varchar('shipping_address', { length: 500 }).notNull(),
  createdAt: datetime('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  userId: int('user_id', { unsigned: true })
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
});

export const orderItems = mysqlTable(
  'order_items',
  {
    orderId: int('order_id', { unsigned: true })
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    productId: int('product_id', { unsigned: true })
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    size: decimal('size', { precision: 3, scale: 1, mode: 'number' }).notNull(),
    quantity: smallint('quantity', { unsigned: true }).notNull(),
    unitPrice: decimal('unit_price', {
      precision: 10,
      scale: 2,
      mode: 'number',
    }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.orderId, table.productId, table.size] }),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

export const brandsRelations = relations(brands, ({ many }) => ({
  products: many(products),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  brand: one(brands, {
    fields: [products.brandId],
    references: [brands.id],
  }),
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  sizes: many(productSizes),
  orderItems: many(orderItems),
}));

export const productSizesRelations = relations(productSizes, ({ one }) => ({
  product: one(products, {
    fields: [productSizes.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));
