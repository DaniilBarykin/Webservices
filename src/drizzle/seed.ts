import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import * as argon2 from 'argon2';
import * as schema from './schema';
import { Role } from '../types/auth';

const connection = mysql.createPool({
  uri: process.env.DATABASE_URL,
  connectionLimit: 5,
});

const db = drizzle(connection, {
  schema,
  mode: 'default',
});

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    hashLength: 32,
    timeCost: 2,
    memoryCost: 2 ** 16,
  });
}

async function resetDatabase() {
  console.log('🗑️ Resetting database...');

  await db.delete(schema.orderItems);
  await db.delete(schema.orders);
  await db.delete(schema.productSizes);
  await db.delete(schema.products);
  await db.delete(schema.brands);
  await db.delete(schema.categories);
  await db.delete(schema.users);

  console.log('✅ Database reset completed\n');
}

async function seedUsers() {
  console.log('👥 Seeding users...');

  const passwordHash = await hashPassword('12345678');

  await db.insert(schema.users).values([
    {
      id: 1,
      name: 'Admin Webshop',
      email: 'admin@webshop.be',
      passwordHash,
      roles: [Role.ADMIN, Role.USER],
    },
    {
      id: 2,
      name: 'Jan Janssens',
      email: 'jan.janssens@webshop.be',
      passwordHash,
      roles: [Role.USER],
    },
    {
      id: 3,
      name: 'Sara Peeters',
      email: 'sara.peeters@webshop.be',
      passwordHash,
      roles: [Role.USER],
    },
  ]);

  console.log('✅ Users seeded successfully\n');
}

async function seedBrands() {
  console.log('🏷️ Seeding brands...');

  await db.insert(schema.brands).values([
    {
      id: 1,
      name: 'Nike',
      country: 'Verenigde Staten',
      website: 'https://www.nike.com',
    },
    {
      id: 2,
      name: 'Adidas',
      country: 'Duitsland',
      website: 'https://www.adidas.com',
    },
    {
      id: 3,
      name: 'Dr. Martens',
      country: 'Verenigd Koninkrijk',
      website: 'https://www.drmartens.com',
    },
    { id: 4, name: 'Bullboxer', country: 'Nederland', website: null },
  ]);

  console.log('✅ Brands seeded successfully\n');
}

async function seedCategories() {
  console.log('📂 Seeding categories...');

  await db.insert(schema.categories).values([
    { id: 1, name: 'Sneakers', description: 'Casual schoenen voor elke dag' },
    { id: 2, name: 'Laarzen', description: 'Stevige schoenen voor de winter' },
    { id: 3, name: 'Loopschoenen', description: 'Voor training en wedstrijd' },
    { id: 4, name: 'Sandalen', description: null },
  ]);

  console.log('✅ Categories seeded successfully\n');
}

async function seedProducts() {
  console.log('👟 Seeding products...');

  await db.insert(schema.products).values([
    {
      id: 1,
      name: 'Air Max 90',
      description: 'Iconische sneaker met zichtbare Air-demping',
      price: 149.99,
      color: 'Wit',
      gender: 'unisex',
      brandId: 1,
      categoryId: 1,
      createdAt: new Date(2026, 9, 1, 10, 0),
    },
    {
      id: 2,
      name: 'Pegasus 41',
      description: 'Veelzijdige loopschoen voor dagelijkse trainingen',
      price: 139.95,
      color: 'Zwart',
      gender: 'men',
      brandId: 1,
      categoryId: 3,
      createdAt: new Date(2026, 9, 5, 10, 0),
    },
    {
      id: 3,
      name: 'Stan Smith',
      description: 'Tijdloze tennisschoen in leer',
      price: 99.95,
      color: 'Wit/Groen',
      gender: 'unisex',
      brandId: 2,
      categoryId: 1,
      createdAt: new Date(2026, 9, 10, 10, 0),
    },
    {
      id: 4,
      name: 'Ultraboost 5',
      description: 'Loopschoen met Boost-demping',
      price: 189.95,
      color: 'Blauw',
      gender: 'women',
      brandId: 2,
      categoryId: 3,
      createdAt: new Date(2026, 9, 15, 10, 0),
    },
    {
      id: 5,
      name: '1460 Smooth',
      description: 'De originele 8-gaatsboot',
      price: 199.0,
      color: 'Zwart',
      gender: 'unisex',
      brandId: 3,
      categoryId: 2,
      createdAt: new Date(2026, 9, 20, 10, 0),
    },
    {
      id: 6,
      name: 'Chelsea Boot',
      description: 'Enkellaars met elastiek aan de zijkant',
      price: 89.99,
      color: 'Bruin',
      gender: 'women',
      brandId: 4,
      categoryId: 2,
      createdAt: new Date(2026, 9, 25, 10, 0),
    },
  ]);

  const sizeRows = (
    productId: number,
    sizes: number[],
    stock: number,
  ): (typeof schema.productSizes.$inferInsert)[] =>
    sizes.map((size, index) => ({
      productId,
      size,
      stock: index % 3 === 0 ? 0 : stock,
    }));

  await db
    .insert(schema.productSizes)
    .values([
      ...sizeRows(1, [40, 41, 42, 42.5, 43, 44, 45], 8),
      ...sizeRows(2, [41, 42, 43, 44, 45, 46], 5),
      ...sizeRows(3, [36, 37, 38, 39, 40, 41, 42, 43], 10),
      ...sizeRows(4, [36, 37, 38, 39, 40], 4),
      ...sizeRows(5, [37, 38, 39, 40, 41, 42, 43, 44], 3),
      ...sizeRows(6, [36, 37, 38, 39, 40, 41], 6),
    ]);

  console.log('✅ Products seeded successfully\n');
}

async function seedOrders() {
  console.log('🧾 Seeding orders...');

  await db.insert(schema.orders).values([
    {
      id: 1,
      userId: 2,
      status: 'delivered',
      shippingAddress: 'Kerkstraat 12, 9000 Gent',
      createdAt: new Date(2026, 10, 2, 14, 30),
    },
    {
      id: 2,
      userId: 2,
      status: 'pending',
      shippingAddress: 'Kerkstraat 12, 9000 Gent',
      createdAt: new Date(2026, 11, 10, 9, 15),
    },
    {
      id: 3,
      userId: 3,
      status: 'shipped',
      shippingAddress: 'Stationsplein 3, 2000 Antwerpen',
      createdAt: new Date(2026, 11, 12, 18, 45),
    },
  ]);

  await db.insert(schema.orderItems).values([
    { orderId: 1, productId: 1, size: 42, quantity: 1, unitPrice: 139.99 },
    { orderId: 1, productId: 3, size: 42, quantity: 1, unitPrice: 99.95 },
    { orderId: 2, productId: 5, size: 43, quantity: 1, unitPrice: 199.0 },
    { orderId: 3, productId: 4, size: 38, quantity: 2, unitPrice: 189.95 },
  ]);

  console.log('✅ Orders seeded successfully\n');
}

async function main() {
  console.log('🌱 Starting database seeding...\n');

  await resetDatabase();
  await seedUsers();
  await seedBrands();
  await seedCategories();
  await seedProducts();
  await seedOrders();

  console.log('🎉 Database seeding completed successfully!');
}

main()
  .then(async () => {
    await connection.end();
  })
  .catch(async (e) => {
    console.error(e);
    await connection.end();
    process.exit(1);
  });
