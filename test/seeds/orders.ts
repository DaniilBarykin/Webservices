import { DatabaseProvider } from '../../src/drizzle/drizzle.provider';
import { orderItems, orders } from '../../src/drizzle/schema';

export const ORDERS_SEED = [
  {
    id: 1,
    userId: 1,
    status: 'pending' as const,
    shippingAddress: 'Kerkstraat 1, 9000 Gent',
    createdAt: new Date(2026, 1, 1, 10, 0),
  },
  {
    id: 2,
    userId: 1,
    status: 'delivered' as const,
    shippingAddress: 'Kerkstraat 1, 9000 Gent',
    createdAt: new Date(2026, 0, 15, 10, 0),
  },
  {
    id: 3,
    userId: 2,
    status: 'shipped' as const,
    shippingAddress: 'Adminlaan 2, 1000 Brussel',
    createdAt: new Date(2026, 1, 5, 10, 0),
  },
];

export const ORDER_ITEMS_SEED = [
  { orderId: 1, productId: 1, size: 42, quantity: 2, unitPrice: 149.99 },
  { orderId: 1, productId: 2, size: 44, quantity: 1, unitPrice: 99.95 },
  { orderId: 2, productId: 3, size: 38, quantity: 1, unitPrice: 110 },
  { orderId: 3, productId: 2, size: 42, quantity: 1, unitPrice: 99.95 },
];

export async function seedOrders(drizzle: DatabaseProvider) {
  await drizzle.insert(orders).values(ORDERS_SEED);
  await drizzle.insert(orderItems).values(ORDER_ITEMS_SEED);
}

export async function clearOrders(drizzle: DatabaseProvider) {
  await drizzle.delete(orderItems);
  await drizzle.delete(orders);
}
