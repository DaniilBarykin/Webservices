import { int, mysqlTable, varchar, json } from 'drizzle-orm/mysql-core';

export const users = mysqlTable('users', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 })
    .notNull()
    .unique('idx_user_email_unique'),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  roles: json('roles').notNull(),
});
