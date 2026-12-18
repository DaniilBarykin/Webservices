import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  DatabaseProvider,
  DrizzleAsyncProvider,
} from '../src/drizzle/drizzle.provider';
import { createTestApp } from './helpers/create-app';
import { login, loginAdmin } from './helpers/login';
import testAuthHeader from './helpers/testAuthHeader';
import { BRANDS_SEED, clearCatalog, seedCatalog } from './seeds/catalog';
import { clearUsers, seedUsers } from './seeds/users';

describe('Brands', () => {
  let app: INestApplication;
  let drizzle: DatabaseProvider;
  let userToken: string;
  let adminToken: string;

  const url = '/api/brands';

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

  describe('GET /api/brands', () => {
    it('should 200 and return all brands with their product count', async () => {
      const response = await request(app.getHttpServer())
        .get(url)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.items).toEqual([
        { ...BRANDS_SEED[1], productCount: 2 },
        { ...BRANDS_SEED[2], productCount: 0 },
        { ...BRANDS_SEED[0], productCount: 1 },
      ]);
    });

    testAuthHeader(() => request(app.getHttpServer()).get(url));
  });

  describe('GET /api/brands/:id', () => {
    it('should 200 and return the brand with its products', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/1`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject(BRANDS_SEED[0]);
      expect(
        response.body.products.map(({ name }: { name: string }) => name),
      ).toEqual(['Air Max 90']);
    });

    it('should 404 for a non-existing brand', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/999`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No brand with this id exists');
    });

    testAuthHeader(() => request(app.getHttpServer()).get(`${url}/1`));
  });

  describe('POST, PUT and DELETE /api/brands', () => {
    let createdId: number;

    it('should 201 and create a brand', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: 'Puma',
          country: 'Duitsland',
          website: 'https://www.puma.com',
        });

      expect(response.statusCode).toBe(201);
      expect(response.body).toMatchObject({
        name: 'Puma',
        country: 'Duitsland',
        website: 'https://www.puma.com',
        products: [],
      });
      createdId = response.body.id;
    });

    it('should 409 with a duplicate name', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Nike' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'A brand with this name already exists',
      );
    });

    it('should 400 with invalid data', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Reebok', website: 'geen-url' });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body).toHaveProperty('website');
    });

    it('should 403 for a normal user', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({ name: 'Asics' });

      expect(response.statusCode).toBe(403);
    });

    it('should 200 and update a brand', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Puma SE' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({
        id: createdId,
        name: 'Puma SE',
        country: null,
        website: null,
      });
    });

    it('should 404 when updating a non-existing brand', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/999`)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'Puma SE' });

      expect(response.statusCode).toBe(404);
    });

    it('should 409 when deleting a brand that still has products', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'This brand still has products and cannot be deleted',
      );
    });

    it('should 204 and delete an empty brand', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
    });

    it('should 404 when deleting a non-existing brand', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/${createdId}`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
    });

    testAuthHeader(() => request(app.getHttpServer()).delete(`${url}/3`));
  });
});
