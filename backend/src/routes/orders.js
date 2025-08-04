import express from 'express';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getOrdersByUser
} from '../controllers/orderController.js';

const router = express.Router();

// All order routes require authentication
router.use(protect);

// Validation rules
const createOrderValidation = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('Order must contain at least one item'),
  body('items.*.product')
    .isMongoId()
    .withMessage('Invalid product ID'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  // Either use saved addresses or provide new ones
  body('billingAddressId')
    .optional()
    .isMongoId()
    .withMessage('Invalid billing address ID'),
  body('shippingAddressId')
    .optional()
    .isMongoId()
    .withMessage('Invalid shipping address ID'),
  // For guest checkout or new addresses
  body('billingAddress.firstName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Billing first name is required'),
  body('billingAddress.email')
    .optional()
    .isEmail()
    .withMessage('Valid billing email is required'),
  body('shippingAddress.firstName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Shipping first name is required'),
  body('payment.method')
    .isIn(['credit_card', 'debit_card', 'paypal', 'stripe'])
    .withMessage('Invalid payment method')
];

const orderIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid order ID')
];

// Customer routes
router.post('/', createOrderValidation, validate, createOrder);
router.get('/my-orders', getOrdersByUser);
router.get('/:id', orderIdValidation, validate, getOrder);
router.put('/:id/cancel', orderIdValidation, validate, cancelOrder);

// Admin routes
router.get('/', authorize('admin'), getOrders);
router.put('/:id/status', 
  authorize('admin'), 
  orderIdValidation, 
  body('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded']),
  validate, 
  updateOrderStatus
);

export default router;