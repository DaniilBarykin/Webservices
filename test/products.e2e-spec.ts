import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  DatabaseProvider,
  DrizzleAsyncProvider,
} from '../src/drizzle/drizzle.provider';
import { createTestApp } from './helpers/create-app';
import { login, loginAdmin } from './helpers/login';
import testAuthHeader from './helpers/testAuthHeader';
import { clearCatalog, seedCatalog } from './seeds/catalog';
import { clearOrders, seedOrders } from './seeds/orders';
import { clearUsers, seedUsers } from './seeds/users';

const createImage = (format: 'jpeg' | 'png' = 'jpeg') =>
  sharp({
    create: { width: 1600, height: 800, channels: 3, background: '#336699' },
  })
    [format]()
    .toBuffer();

describe('Products', () => {
  let app: INestApplication;
  let drizzle: DatabaseProvider;
  let userToken: string;
  let adminToken: string;

  const url = '/api/products';

  const validProduct = {
    name: 'Gazelle',
    description: 'Retro sneaker',
    price: 110,
    color: 'Blauw',
    gender: 'unisex',
    brandId: 2,
    categoryId: 1,
    sizes: [
      { size: 40, stock: 3 },
      { size: 41.5, stock: 0 },
    ],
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
    await rm(path.resolve('uploads-test'), { recursive: true, force: true });
  });

  describe('GET /api/products', () => {
    it('should 200 and return all products, newest first', async () => {
      const response = await request(app.getHttpServer())
        .get(url)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({ page: 1, pageSize: 10, total: 3 });
      expect(response.body.items.map(({ id }: { id: number }) => id)).toEqual([
        3, 2, 1,
      ]);
      expect(response.body.items[2]).toEqual({
        id: 1,
        name: 'Air Max 90',
        price: 149.99,
        color: 'Wit',
        gender: 'unisex',
        imageUrl: null,
        brand: { id: 1, name: 'Nike' },
        category: { id: 1, name: 'Sneakers' },
        totalStock: 7,
      });
    });

    it('should 200 and paginate', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?page=2&pageSize=2`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
      expect(response.body.items.map(({ id }: { id: number }) => id)).toEqual([
        1,
      ]);
    });

    it('should 200 and filter on search, brand, category and gender', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?search=smith&brandId=2&categoryId=1&gender=men`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.total).toBe(1);
      expect(response.body.items[0].name).toBe('Stan Smith');
    });

    it('should 200 and filter on price range', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?minPrice=100&maxPrice=130`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body.items.map(({ id }: { id: number }) => id)).toEqual([
        3,
      ]);
    });

    it('should 200 and only return products in stock in the given size', async () => {
      const inStock = await request(app.getHttpServer())
        .get(`${url}?size=42`)
        .auth(userToken, { type: 'bearer' });
      const soldOut = await request(app.getHttpServer())
        .get(`${url}?size=42.5`)
        .auth(userToken, { type: 'bearer' });

      expect(inStock.body.items.map(({ id }: { id: number }) => id)).toEqual([
        2, 1,
      ]);
      expect(soldOut.body.total).toBe(0);
    });

    it('should 400 with an invalid gender filter', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}?gender=kids`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body).toHaveProperty('gender');
    });

    testAuthHeader(() => request(app.getHttpServer()).get(url));
  });

  describe('GET /api/products/:id', () => {
    it('should 200 and return the product with its sizes', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/1`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        name: 'Air Max 90',
        description: 'Iconische sneaker',
        brand: { id: 1, name: 'Nike' },
        category: { id: 1, name: 'Sneakers' },
        totalStock: 7,
        inStock: true,
        sizes: [
          { size: 42, stock: 5 },
          { size: 42.5, stock: 0 },
          { size: 43, stock: 2 },
        ],
      });
    });

    it('should 404 when requesting a non-existing product', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/999`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No product with this id exists');
    });

    it('should 400 with an invalid id', async () => {
      const response = await request(app.getHttpServer())
        .get(`${url}/abc`)
        .auth(userToken, { type: 'bearer' });

      expect(response.statusCode).toBe(400);
    });

    testAuthHeader(() => request(app.getHttpServer()).get(`${url}/1`));
  });

  describe('POST /api/products', () => {
    let createdId: number;

    afterAll(async () => {
      if (createdId) {
        await request(app.getHttpServer())
          .delete(`${url}/${createdId}`)
          .auth(adminToken, { type: 'bearer' });
      }
    });

    it('should 201 and return the created product', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send(validProduct);

      expect(response.statusCode).toBe(201);
      expect(response.body).toMatchObject({
        name: 'Gazelle',
        price: 110,
        brand: { id: 2, name: 'Adidas' },
        category: { id: 1, name: 'Sneakers' },
        totalStock: 3,
        inStock: true,
        sizes: [
          { size: 40, stock: 3 },
          { size: 41.5, stock: 0 },
        ],
      });
      createdId = response.body.id;
    });

    it('should 403 when a normal user creates a product', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(userToken, { type: 'bearer' })
        .send(validProduct);

      expect(response.statusCode).toBe(403);
      expect(response.body.message).toBe(
        'You do not have access to this resource',
      );
    });

    it('should 400 when required fields are missing', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ name: 'X' });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body).toHaveProperty('price');
      expect(response.body.details.body).toHaveProperty('sizes');
      expect(response.body.details.body).toHaveProperty('name');
    });

    it('should 400 with a duplicate size', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({
          ...validProduct,
          sizes: [
            { size: 40, stock: 1 },
            { size: 40, stock: 2 },
          ],
        });

      expect(response.statusCode).toBe(400);
      expect(response.body.details.body.sizes).toContain(
        'every size can only be listed once',
      );
    });

    it('should 400 with a size that is not a whole or half size', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ ...validProduct, sizes: [{ size: 40.3, stock: 1 }] });

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe(
        'Only whole or half sizes are allowed, got: 40.3',
      );
    });

    it('should 404 with an unknown brand', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ ...validProduct, brandId: 999 });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No brand with this id exists');
    });

    it('should 404 with an unknown category', async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send({ ...validProduct, categoryId: 999 });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('No category with this id exists');
    });

    testAuthHeader(() =>
      request(app.getHttpServer()).post(url).send(validProduct),
    );
  });

  describe('PUT /api/products/:id', () => {
    it('should 200 and replace the product and its sizes', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/3`)
        .auth(adminToken, { type: 'bearer' })
        .send({
          name: 'Winterlaars XL',
          price: 125.5,
          color: 'Zwart',
          gender: 'women',
          brandId: 1,
          categoryId: 2,
          sizes: [{ size: 39, stock: 7 }],
        });

      expect(response.statusCode).toBe(200);
      expect(response.body).toMatchObject({
        id: 3,
        name: 'Winterlaars XL',
        description: null,
        price: 125.5,
        brand: { id: 1, name: 'Nike' },
        sizes: [{ size: 39, stock: 7 }],
        totalStock: 7,
      });
    });

    it('should 404 when updating a non-existing product', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/999`)
        .auth(adminToken, { type: 'bearer' })
        .send(validProduct);

      expect(response.statusCode).toBe(404);
    });

    it('should 403 for a normal user', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/3`)
        .auth(userToken, { type: 'bearer' })
        .send(validProduct);

      expect(response.statusCode).toBe(403);
    });

    testAuthHeader(() =>
      request(app.getHttpServer()).put(`${url}/3`).send(validProduct),
    );
  });

  describe('PUT/DELETE /api/products/:id/image', () => {
    let imageUrl: string;

    it('should 200, resize the image and store it as WebP', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', await createImage(), 'shoe.jpg');

      expect(response.statusCode).toBe(200);
      imageUrl = response.body.imageUrl;
      expect(imageUrl).toMatch(
        /^\/api\/uploads\/products\/product-1-.+\.webp$/,
      );

      const file = await request(app.getHttpServer()).get(imageUrl);
      expect(file.statusCode).toBe(200);
      const { width, format } = await sharp(file.body as Buffer).metadata();
      expect(format).toBe('webp');
      expect(width).toBe(1200);
    });

    it('should 200 and remove the previous image when uploading a new one', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', await createImage('png'), 'shoe.png');

      expect(response.statusCode).toBe(200);
      expect(response.body.imageUrl).not.toBe(imageUrl);
      expect(existsSync(path.resolve('uploads-test', imageUrl.slice(13)))).toBe(
        false,
      );
      imageUrl = response.body.imageUrl;
    });

    it('should 400 when no file is sent', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe('An image file is required');
    });

    it('should 400 when the file is not an image', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', Buffer.from('geen afbeelding'), 'shoe.jpg');

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe(
        'The uploaded file is not a valid JPEG, PNG or WebP image',
      );
    });

    it('should 413 when the file is too large', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', Buffer.alloc(2 * 1024 * 1024), 'big.jpg');

      expect(response.statusCode).toBe(413);
    });

    it('should 404 when uploading for a non-existing product', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/999/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', await createImage(), 'shoe.jpg');

      expect(response.statusCode).toBe(404);
    });

    it('should 403 for a normal user', async () => {
      const response = await request(app.getHttpServer())
        .put(`${url}/1/image`)
        .auth(userToken, { type: 'bearer' })
        .attach('image', await createImage(), 'shoe.jpg');

      expect(response.statusCode).toBe(403);
    });

    it('should 204 and delete the image', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
      expect(existsSync(path.resolve('uploads-test', imageUrl.slice(13)))).toBe(
        false,
      );
    });

    it('should 404 when the product has no image', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1/image`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(404);
      expect(response.body.message).toBe('This product has no image');
    });

    it('should 404 for an unknown or invalid image name', async () => {
      const unknown = await request(app.getHttpServer()).get(
        '/api/uploads/products/product-1-00000000-0000-0000-0000-000000000000.webp',
      );
      const invalid = await request(app.getHttpServer()).get(
        '/api/uploads/products/..%2F..%2Fpackage.json',
      );

      expect(unknown.statusCode).toBe(404);
      expect(invalid.statusCode).toBe(404);
    });

    testAuthHeader(() => request(app.getHttpServer()).put(`${url}/1/image`));
  });

  describe('DELETE /api/products/:id', () => {
    it('should 409 when the product has been ordered', async () => {
      const response = await request(app.getHttpServer())
        .delete(`${url}/1`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'This product has been ordered and cannot be deleted',
      );
    });

    it('should 204 and delete a product without orders, including its image', async () => {
      const created = await request(app.getHttpServer())
        .post(url)
        .auth(adminToken, { type: 'bearer' })
        .send(validProduct);
      const uploaded = await request(app.getHttpServer())
        .put(`${url}/${created.body.id}/image`)
        .auth(adminToken, { type: 'bearer' })
        .attach('image', await createImage(), 'shoe.jpg');

      const response = await request(app.getHttpServer())
        .delete(`${url}/${created.body.id}`)
        .auth(adminToken, { type: 'bearer' });

      expect(response.statusCode).toBe(204);
      expect(
        existsSync(
          path.resolve('uploads-test', uploaded.body.imageUrl.slice(13)),
        ),
      ).toBe(false);

      const check = await request(app.getHttpServer())
        .get(`${url}/${created.body.id}`)
        .auth(adminToken, { type: 'bearer' });
      expect(check.statusCode).toBe(404);
    });

    it('should 404 when deleting a non-existing product', async () => {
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
