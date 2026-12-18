import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  DatabaseProvider,
  DrizzleAsyncProvider,
} from '../src/drizzle/drizzle.provider';
import { createTestApp } from './helpers/create-app';
import { login, loginAdmin } from './helpers/login';
import testAuthHeader from './helpers/testAuthHeader';
import { CATEGORIES_SEED, clearCatalog, seedCatalog } from './seeds/catalog';
import { clearUsers, seedUsers } from './seeds/users';

describe('Categories', () => {
  let app: INestApplication;
  let drizzle: DatabaseProvider;
  let userToken: string;
  let adminToken: string;

  const url = '/api/categories';

  beforeAll(async () => {
    app = await createTestApp();
    drizzle = app.get(DrizzleAsyncProvider);

    await seedUsers(app, drizzle);
    await seedCatalog(drizzle);

    userToken = await login(app);
    adminToken = await loginAdmin(app);
  });

  afterAll(async () => {
    await clearCatalog(drizzle);
    await clearUsers(drizzle);
    await app.close();
  });

  describe('GET /api/categories', () => {
    it('should 200 and return all categories with their product count', async () => {
      const response = await request(app.getHttpServer())
        .get(url)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.items).toEqual([
        { ...CATEGORIES_SEED[1], productCount: 1 },
        { ...CATEGORIES_SEED[2], productCount: 0 },
        { ...CATEGORIES_SEED[0], productCount: 2 },
      ]);
    });

    testAuthHeader(() => request(app.getHttpServer()).get(url));
  });

  describe('GET /api/categories/:id', () => {
    it('should 200 and return the category with its products', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/1`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject(CATEGORIES_SEED[0]);
      expect(
        response.body.products.map(({ name }: { name: string }) => name),
      ).toEqual(['Air Max 90', 'Stan Smith']);
    });

    it('should 404 for a non-existing category', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/999`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No category with this id exists');
    });

    testAuthHeader(() => request(app.getHttpServer()).get(`${url}/1`));
  });

  describe('POST, PUT and DELETE /api/categories', () => {
    let createdId: number;

    it('should 201 and create a category', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Pantoffels', description: 'Voor thuis' });

      expect(response.statusCode).toBe(201);
      expect(response.body).toMatchObject({
        name: 'Pantoffels',
        description: 'Voor thuis',
        products: [],
      });
      createdId = response.body.id;
    });

    it('should 409 with a duplicate name', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Sneakers' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'A category with this name already exists',
      );
    });

    it('should 400 with invalid data', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'X', extra: true });

      expect(response.statusCode).toBe(400);
    });

    it('should 403 for a normal user', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({ name: 'Klompen' });

      expect(response.statusCode).toBe(403);
    });

    it('should 200 and update a category', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Sloffen' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({
        id: createdId,
        name: 'Sloffen',
        description: null,
      });
    });

    it('should 404 when updating a non-existing category', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/999`)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Sloffen' });

      expect(response.statusCode).toBe(404);
    });

    it('should 409 when deleting a category that still has products', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'This category still contains products and cannot be deleted',
      );
    });

    it('should 204 and delete an empty category', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
    });

    it('should 404 when deleting a non-existing category', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
    });

    testAuthHeader(() => request(app.getHttpServer()).delete(`${url}/3`));
  });
});
