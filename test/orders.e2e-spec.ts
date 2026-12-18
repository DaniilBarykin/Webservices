import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { and, eq } from 'drizzle-orm';
import {
  DatabaseProvider,
  DrizzleAsyncProvider,
} from '../src/drizzle/drizzle.provider';
import { productSizes } from '../src/drizzle/schema';
import { createTestApp } from './helpers/create-app';
import { login, loginAdmin } from './helpers/login';
import testAuthHeader from './helpers/testAuthHeader';
import { clearCatalog, seedCatalog } from './seeds/catalog';
import { clearOrders, seedOrders } from './seeds/orders';
import { clearUsers, seedUsers } from './seeds/users';

describe('Orders', () => {
  let app: INestApplication;
  let drizzle: DatabaseProvider;
  let userToken: string;
  let adminToken: string;

  const url = '/api/orders';

  const getStock = async (productId: number, size: number) => {
    const row = await drizzle.query.productSizes.findFirst({
      where: and(
        eq(productSizes.productId, productId),
        eq(productSizes.size, size),
      ),
    });
    return row?.stock;
  };

  const resetData = async () => {
    await clearOrders(drizzle);
    await clearCatalog(drizzle);
    await seedCatalog(drizzle);
    await seedOrders(drizzle);
  };

  beforeAll(async () => {
    app = await createTestApp();
    drizzle = app.get(DrizzleAsyncProvider);

    await seedUsers(app, drizzle);
    await seedCatalog(drizzle);
    await seedOrders(drizzle);

    userToken = await login(app);
    adminToken = await loginAdmin(app);
  });

  afterAll(async () => {
    await clearOrders(drizzle);
    await clearCatalog(drizzle);
    await clearUsers(drizzle);
    await app.close();
  });

  describe('GET /api/orders', () => {
    it('should 200 and only return the orders of a normal user', async () => {
      const response = await request(app.getHttpServer())
        .get(url)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.total).toBe(2);
      expect(response.body.items[0]).toEqual({
        id: 1,
        status: 'pending',
        shippingAddress: 'Kerkstraat 1, 9000 Gent',
        createdAt: new Date(2026, 1, 1, 10, 0).toJSON(),
        customer: { id: 1, name: 'Test User' },
        itemCount: 3,
        totalPrice: 399.93,
      });
    });

    it('should 200 and return all orders for an admin', async () => {
      const response = await request(app.getHttpServer())
        .get(url)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.total).toBe(3);
      expect(response.body.items.map(({ id }: { id: number }) => id)).toEqual([
        3, 1, 2,
      ]);
    });

    it('should 200 and filter on status', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?status=delivered`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.total).toBe(1);
      expect(response.body.items[0].id).toBe(2);
    });

    it('should 400 with an invalid status filter', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?status=lost`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(400);
    });

    testAuthHeader(() => request(app.getHttpServer()).get(url));
  });

  describe('GET /api/orders/:id', () => {
    it('should 200 and return the order with its lines and total', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/1`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        status: 'pending',
        customer: { id: 1, name: 'Test User' },
        itemCount: 3,
        totalPrice: 399.93,
      });
      expect(response.body.items).toEqual(
        expect.arrayContaining([
          {
            product: {
              id: 1,
              name: 'Air Max 90',
              price: 149.99,
              color: 'Wit',
              imageUrl: null,
            },
            size: 42,
            quantity: 2,
            unitPrice: 149.99,
            subtotal: 299.98,
          },
        ]),
      );
    });

    it('should 404 when a user requests the order of someone else', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/3`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No order with this id exists');
    });

    it('should 200 when an admin requests the order of someone else', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/1`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
    });

    testAuthHeader(() => request(app.getHttpServer()).get(`${url}/1`));
  });

  describe('POST /api/orders', () => {
    afterAll(resetData);

    it('should 201, use the current price and lower the stock', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [
            { productId: 1, size: 43, quantity: 2 },
            { productId: 2, size: 42, quantity: 1 },
          ],
        });

      expect(response.statusCode).toBe(201);
      expect(response.body).toMatchObject({
        status: 'pending',
        shippingAddress: 'Nieuwstraat 10, 9000 Gent',
        customer: { id: 1, name: 'Test User' },
        itemCount: 3,
        totalPrice: 399.93,
      });
      expect(await getStock(1, 43)).toBe(0);
      expect(await getStock(2, 42)).toBe(0);
    });

    it('should 409 and change nothing when stock is insufficient', async () => {
      const before = await getStock(1, 42);

      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [
            { productId: 1, size: 42, quantity: 1 },
            { productId: 2, size: 42, quantity: 1 },
          ],
        });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'Insufficient stock for product 2 in size 42 (only 0 left)',
      );
      expect(await getStock(1, 42)).toBe(before);
    });

    it('should 404 when the size does not exist for the product', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [{ productId: 1, size: 30, quantity: 1 }],
        });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe(
        'Product 1 is not available in size 30',
      );
    });

    it('should 404 when the product does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [{ productId: 999, size: 42, quantity: 1 }],
        });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No product with id 999 exists');
    });

    it('should 400 with an empty order or invalid quantity', async () => {
      const empty = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({ shippingAddress: 'Nieuwstraat 10, 9000 Gent', items: [] });
      const tooMany = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [{ productId: 1, size: 42, quantity: 50 }],
        });

      expect(empty.statusCode).toBe(400);
      expect(empty.body.details.body).toHaveProperty('items');
      expect(tooMany.statusCode).toBe(400);
    });

    it('should 400 when the same product and size are listed twice', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send({
          shippingAddress: 'Nieuwstraat 10, 9000 Gent',
          items: [
            { productId: 1, size: 42, quantity: 1 },
            { productId: 1, size: 42, quantity: 1 },
          ],
        });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body.items).toContain(
        'every product/size combination can only be listed once',
      );
    });

    testAuthHeader(() => request(app.getHttpServer()).post(url).send({}));
  });

  describe('PUT /api/orders/:id', () => {
    afterAll(resetData);

    it('should 200 and change the address of a pending order', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1`)
        .auth(userToken, { type: 'bearer' })
        .send({ shippingAddress: 'Andere straat 5, 8000 Brugge' });

      expect(response.statusCode).toBe(200);
      expect(response.body.shippingAddress).toBe(
        'Andere straat 5, 8000 Brugge',
      );
    });

    it('should 409 when the order is no longer pending', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/2`)
        .auth(userToken, { type: 'bearer' })
        .send({ shippingAddress: 'Andere straat 5, 8000 Brugge' });

      expect(response.statusCode).toBe(409);
    });

    it('should 400 with a too short address', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1`)
        .auth(userToken, { type: 'bearer' })
        .send({ shippingAddress: 'kort' });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body).toHaveProperty('shippingAddress');
    });

    it('should 404 for an order of someone else', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/3`)
        .auth(userToken, { type: 'bearer' })
        .send({ shippingAddress: 'Andere straat 5, 8000 Brugge' });

      expect(response.statusCode).toBe(404);
    });

    testAuthHeader(() => request(app.getHttpServer()).put(`${url}/1`));
  });

  describe('PUT /api/orders/:id/status', () => {
    afterEach(resetData);

    it('should 200 and restore the stock when a user cancels a pending order', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/status`)
        .auth(userToken, { type: 'bearer' })
        .send({ status: 'cancelled' });

      expect(response.statusCode).toBe(200);
      expect(response.body.status).toBe('cancelled');
      expect(await getStock(1, 42)).toBe(7);
      expect(await getStock(2, 44)).toBe(4);
    });

    it('should 403 when a user tries to ship an order', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/status`)
        .auth(userToken, { type: 'bearer' })
        .send({ status: 'shipped' });

      expect(response.statusCode).toBe(403);
      expect(response.body.message).toBe('You can only cancel your own orders');
    });

    it('should 200 when an admin ships a pending order', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/status`)
        .auth(adminToken, { type: 'bearer' })
        .send({ status: 'shipped' });

      expect(response.statusCode).toBe(200);
      expect(response.body.status).toBe('shipped');
      expect(await getStock(1, 42)).toBe(5);
    });

    it('should 409 for a transition that is not allowed', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/2/status`)
        .auth(adminToken, { type: 'bearer' })
        .send({ status: 'pending' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        "Cannot change order status from 'delivered' to 'pending'",
      );
    });

    it('should 400 with an unknown status', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/status`)
        .auth(adminToken, { type: 'bearer' })
        .send({ status: 'lost' });

      expect(response.statusCode).toBe(400);
    });

    testAuthHeader(() => request(app.getHttpServer()).put(`${url}/1/status`));
  });

  describe('DELETE /api/orders/:id', () => {
    afterAll(resetData);

    it('should 204 and restore the stock of a pending order', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
      expect(await getStock(1, 42)).toBe(7);
    });

    it('should 204 and not touch the stock of a shipped order', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/3`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
      expect(await getStock(2, 42)).toBe(1);
    });

    it('should 404 for a non-existing order', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/999`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
    });

    it('should 403 for a normal user', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/2`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(403);
    });

    testAuthHeader(() => request(app.getHttpServer()).delete(`${url}/2`));
  });
});
