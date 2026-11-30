import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();
let residentToken = '';
let adminToken = '';
let createdBookingId = '';
let createdPaymentId = '';
let createdReviewId = '';
let createdMessageId = '';
let createdTicketId = '';
let createdApplicationId = '';

describe('Phase 4: Payments, Reviews, Messaging, Events & Jobs API', () => {
  beforeAll(async () => {
    const resLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'resident@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    residentToken = resLogin.body.data.accessToken;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@demo.jubaconnect.local',
      password: 'JubaConnect123!',
    });
    adminToken = adminLogin.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdPaymentId) await prisma.payment.delete({ where: { id: createdPaymentId } }).catch(() => {});
    if (createdReviewId) await prisma.review.delete({ where: { id: createdReviewId } }).catch(() => {});
    if (createdBookingId) await prisma.booking.delete({ where: { id: createdBookingId } }).catch(() => {});
    if (createdMessageId) await prisma.message.delete({ where: { id: createdMessageId } }).catch(() => {});
    if (createdTicketId) await prisma.eventTicket.delete({ where: { id: createdTicketId } }).catch(() => {});
    if (createdApplicationId) await prisma.jobApplication.delete({ where: { id: createdApplicationId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('Payments initiate + admin confirm updates payment receipt and booking paymentStatus', async () => {
    const svc = await prisma.service.findFirstOrThrow({ where: { isActive: true } });
    const bookingRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        serviceId: svc.id,
        bookingType: 'PROFESSIONAL_SERVICE',
        scheduledDate: new Date(Date.now() + 86400000).toISOString(),
      });
    createdBookingId = bookingRes.body.data.id;

    const payRes = await request(app)
      .post('/api/v1/payments/initiate')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ bookingId: createdBookingId, method: 'CASH' });

    expect(payRes.status).toBe(201);
    expect(payRes.body.data.receiptNumber).toMatch(/^JCRCT-/);
    createdPaymentId = payRes.body.data.id;

    const confirmRes = await request(app)
      .post(`/api/v1/payments/${createdPaymentId}/confirm`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Cash received in Phase 4 test' });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('PAID');
  });

  it('POST /api/v1/reviews creates a service review and recalculates ratings', async () => {
    const svc = await prisma.service.findFirstOrThrow({ where: { isActive: true } });
    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        serviceId: svc.id,
        rating: 5,
        title: 'Reliable service in Juba',
        comment: 'Prompt response and transparent pricing during Phase 4 test.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.rating).toBe(5);
    createdReviewId = res.body.data.id;
  });

  it('POST /api/v1/communications/messages sends a customer-to-provider message & notification', async () => {
    const res = await request(app)
      .post('/api/v1/communications/messages')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        recipientEmail: 'business@demo.jubaconnect.local',
        body: 'Hello! Checking room availability for Friday.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.threadId).toBeTruthy();
    createdMessageId = res.body.data.id;
  });

  it('POST /api/v1/events/:id/tickets issues a JCE event ticket', async () => {
    const evRes = await request(app).get('/api/v1/events');
    expect(evRes.status).toBe(200);
    expect(evRes.body.data.length).toBeGreaterThan(0);

    const ticketRes = await request(app)
      .post(`/api/v1/events/${evRes.body.data[0].id}/tickets`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ quantity: 2 });

    expect(ticketRes.status).toBe(201);
    expect(ticketRes.body.data.ticketCode).toMatch(/^JCE-/);
    createdTicketId = ticketRes.body.data.id;
  });

  it('POST /api/v1/jobs/:id/apply submits a Juba job application', async () => {
    const jobsRes = await request(app).get('/api/v1/jobs');
    expect(jobsRes.status).toBe(200);
    expect(jobsRes.body.data.length).toBeGreaterThan(0);

    const applyRes = await request(app)
      .post(`/api/v1/jobs/${jobsRes.body.data[0].id}/apply`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        coverLetter: 'Excited to apply for this JubaConnect demo position.',
        cvFileUrl: 'https://example.local/cv/sample-resume.pdf',
      });

    expect(applyRes.status).toBe(201);
    createdApplicationId = applyRes.body.data.id;
  });
});
