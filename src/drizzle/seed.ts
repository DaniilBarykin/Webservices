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

async function main() {
  console.log('🌱 Starting database seeding...\n');

  await resetDatabase();
  await seedUsers();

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
