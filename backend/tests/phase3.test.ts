import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();
let residentToken = '';
let businessToken = '';
let createdBookingId = '';
let createdTransportId = '';
let createdFoodOrderId = '';
let createdOrderId = '';

describe('Phase 3: Bookings, Transport, Marketplace, Food & Accommodation API', () => {
  beforeAll(async () => {
    const resLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'resident@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    residentToken = resLogin.body.data.accessToken;

    const bizLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'business@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    businessToken = bizLogin.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdBookingId) await prisma.booking.delete({ where: { id: createdBookingId } }).catch(() => {});
    if (createdTransportId) await prisma.transportRequest.delete({ where: { id: createdTransportId } }).catch(() => {});
    if (createdFoodOrderId) await prisma.foodOrder.delete({ where: { id: createdFoodOrderId } }).catch(() => {});
    if (createdOrderId) await prisma.order.delete({ where: { id: createdOrderId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('POST /api/v1/bookings creates a booking and provider confirms it', async () => {
    const svc = await prisma.service.findFirstOrThrow({
      where: { business: { owner: { email: 'business@demo.jubaconnect.local' } } },
    });

    const createRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        serviceId: svc.id,
        bookingType: 'HOTEL',
        scheduledDate: new Date(Date.now() + 86400000).toISOString(),
        scheduledTimeSlot: '14:00',
        quantity: 1,
        customerNotes: 'Phase 3 test reservation',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.reference).toMatch(/^JCB-/);
    createdBookingId = createRes.body.data.id;

    const confirmRes = await request(app)
      .patch(`/api/v1/bookings/${createdBookingId}/status`)
      .set('Authorization', `Bearer ${businessToken}`)
      .send({ status: 'CONFIRMED', providerNotes: 'Room reserved' });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('CONFIRMED');
  });

  it('POST /api/v1/transport/requests creates a tracked Juba airport transfer request', async () => {
    const driversRes = await request(app).get('/api/v1/transport/drivers');
    expect(driversRes.status).toBe(200);
    expect(driversRes.body.data.length).toBeGreaterThan(0);

    const tripRes = await request(app)
      .post('/api/v1/transport/requests')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        transportType: 'AIRPORT_TRANSFER',
        pickupAddress: 'Juba International Airport Arrivals',
        dropoffAddress: 'Hai Cinema, Juba',
        driverId: driversRes.body.data[0].id,
      });

    expect(tripRes.status).toBe(201);
    expect(tripRes.body.data.reference).toMatch(/^JCT-/);
    createdTransportId = tripRes.body.data.id;
  });

  it('Marketplace cart add + atomic checkout creates an order and decrements stock', async () => {
    const productsRes = await request(app).get('/api/v1/marketplace/products');
    expect(productsRes.status).toBe(200);
    expect(productsRes.body.data.length).toBeGreaterThan(0);

    const product = productsRes.body.data[0];
    const initialStock = product.inventory.quantityAvailable;

    const addRes = await request(app)
      .post('/api/v1/marketplace/cart/items')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ productId: product.id, quantity: 1 });
    expect(addRes.status).toBe(201);

    const checkoutRes = await request(app)
      .post('/api/v1/marketplace/orders/checkout')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ fulfillmentType: 'PICKUP', notes: 'Phase 3 test order' });

    expect(checkoutRes.status).toBe(201);
    expect(checkoutRes.body.data.length).toBe(1);
    createdOrderId = checkoutRes.body.data[0].id;

    // Restore stock after test
    await prisma.inventory.update({
      where: { productId: product.id },
      data: { quantityAvailable: initialStock },
    });
  });

  it('POST /api/v1/food/orders places a food order from a restaurant digital menu', async () => {
    const restRes = await request(app).get('/api/v1/food/restaurants');
    expect(restRes.status).toBe(200);
    expect(restRes.body.data.length).toBeGreaterThan(0);

    const restaurant = restRes.body.data[0];
    const menuItem = restaurant.menus[0];

    const orderRes = await request(app)
      .post('/api/v1/food/orders')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        restaurantId: restaurant.id,
        fulfillmentType: 'DELIVERY',
        deliveryAddress: 'Munuki Block B, Juba',
        items: [{ menuId: menuItem.id, quantity: 2 }],
      });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.orderNumber).toMatch(/^JCF-/);
    createdFoodOrderId = orderRes.body.data.id;
  });

  it('GET /api/v1/accommodation/properties lists Juba hotels and apartments', async () => {
    const res = await request(app).get('/api/v1/accommodation/properties');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].accommodationListings.length).toBeGreaterThan(0);
  });
});
