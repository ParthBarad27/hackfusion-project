// Prompt 93: Order Tests
const request = require('supertest');
const app = require('../../server');
const User = require('../models/User');
const Medicine = require('../models/Medicine');
const Order = require('../models/Order');

describe('Order Tests', () => {
  let user;
  let accessToken;
  let medicine;

  beforeEach(async () => {
    // Create a test user and get token
    const signupRes = await request(app)
      .post('/api/v1/auth/signup')
      .send({
        name: 'Test User',
        email: 'test@example.com',
        phone: '9876543210',
        password: 'Test@123'
      });

    user = signupRes.body.data.user;
    accessToken = signupRes.body.data.accessToken;

    // Create a test medicine
    medicine = await Medicine.create({
      name: 'Paracetamol',
      genericName: 'Acetaminophen',
      dosage: '500mg',
      form: 'tablet',
      stock: 100,
      price: 50,
      requiresPrescription: false,
      category: 'pain-relief',
      isActive: true
    });
  });

  describe('POST /api/v1/orders', () => {
    it('should create order with valid data', async () => {
      const orderData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10
          }
        ],
        deliveryAddress: {
          fullAddress: '123 Test Street',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001'
        }
      };

      const res = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(orderData);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.order).toHaveProperty('_id');
      expect(res.body.data.order.medicines).toHaveLength(1);
      expect(res.body.data.order.totalAmount).toBe(500); // 50 * 10
    });

    it('should fail when medicine is out of stock', async () => {
      // Update medicine stock to 0
      await Medicine.findByIdAndUpdate(medicine._id, { stock: 0 });

      const orderData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10
          }
        ]
      };

      const res = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(orderData);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should fail when prescription is required but not provided', async () => {
      // Update medicine to require prescription
      await Medicine.findByIdAndUpdate(medicine._id, { requiresPrescription: true });

      const orderData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10
          }
        ]
      };

      const res = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(orderData);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should fail without authentication', async () => {
      const orderData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10
          }
        ]
      };

      const res = await request(app)
        .post('/api/v1/orders')
        .send(orderData);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/orders', () => {
    beforeEach(async () => {
      // Create some test orders
      await Order.create({
        user: user.id,
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10,
            price: 50,
            subtotal: 500
          }
        ],
        totalAmount: 500,
        status: 'pending'
      });
    });

    it('should get user orders with pagination', async () => {
      const res = await request(app)
        .get('/api/v1/orders?page=1&limit=10')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orders).toBeInstanceOf(Array);
      expect(res.body.data).toHaveProperty('pagination');
    });

    it('should filter orders by status', async () => {
      const res = await request(app)
        .get('/api/v1/orders?status=pending')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orders.every(order => order.status === 'pending')).toBe(true);
    });
  });

  describe('PUT /api/v1/orders/:id', () => {
    let order;

    beforeEach(async () => {
      order = await Order.create({
        user: user.id,
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10,
            price: 50,
            subtotal: 500
          }
        ],
        totalAmount: 500,
        status: 'pending',
        paymentStatus: 'pending'
      });
    });

    it('should update order before payment', async () => {
      const updateData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 5
          }
        ]
      };

      const res = await request(app)
        .put(`/api/v1/orders/${order._id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updateData);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should fail to update order after payment', async () => {
      // Mark order as paid
      await Order.findByIdAndUpdate(order._id, { paymentStatus: 'completed' });

      const updateData = {
        medicines: [
          {
            medicine: medicine._id,
            quantity: 5
          }
        ]
      };

      const res = await request(app)
        .put(`/api/v1/orders/${order._id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updateData);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('DELETE /api/v1/orders/:id/cancel', () => {
    let order;

    beforeEach(async () => {
      order = await Order.create({
        user: user.id,
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10,
            price: 50,
            subtotal: 500
          }
        ],
        totalAmount: 500,
        status: 'pending'
      });
    });

    it('should cancel order before dispatch', async () => {
      const res = await request(app)
        .delete(`/api/v1/orders/${order._id}/cancel`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should fail to cancel order after dispatch', async () => {
      // Mark order as dispatched
      await Order.findByIdAndUpdate(order._id, { status: 'dispatched' });

      const res = await request(app)
        .delete(`/api/v1/orders/${order._id}/cancel`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/orders/:id/reorder', () => {
    let previousOrder;

    beforeEach(async () => {
      previousOrder = await Order.create({
        user: user.id,
        medicines: [
          {
            medicine: medicine._id,
            quantity: 10,
            price: 50,
            subtotal: 500
          }
        ],
        totalAmount: 500,
        status: 'delivered'
      });
    });

    it('should reorder from previous order', async () => {
      const res = await request(app)
        .post(`/api/v1/orders/${previousOrder._id}/reorder`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.order).toHaveProperty('_id');
    });

    it('should fail to reorder when items are out of stock', async () => {
      // Update medicine stock to 0
      await Medicine.findByIdAndUpdate(medicine._id, { stock: 0 });

      const res = await request(app)
        .post(`/api/v1/orders/${previousOrder._id}/reorder`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
