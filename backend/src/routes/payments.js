import express from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  createOrderPaymentIntent,
  createCartPaymentIntent,
  confirmPaymentAndCreateOrder,
  processRefund,
  getPaymentMethods,
  createPaymentMethodSetup,
  handleStripeWebhook,
  removePaymentMethod,
  updatePaymentMethodDetails,
  payWithSavedMethod,
  getPaymentAnalytics,
  retryFailedPayment
} from '../controllers/paymentController.js';

const router = express.Router();

// Webhook endpoint (must be before other middleware)
router.post('/webhook', express.raw({ type: 'application/json' }), handleStripeWebhook);

// All other payment routes require authentication
router.use(protect);

// Validation rules
const createPaymentIntentValidation = [
  body('orderId')
    .optional()
    .isMongoId()
    .withMessage('Invalid order ID'),
  body('shippingMethod')
    .optional()
    .isIn(['standard', 'express', 'overnight'])
    .withMessage('Invalid shipping method')
];

const confirmPaymentValidation = [
  body('paymentIntentId')
    .notEmpty()
    .withMessage('Payment intent ID is required'),
  // Either use saved addresses or provide new ones
  body('billingAddressId')
    .optional()
    .isMongoId()
    .withMessage('Invalid billing address ID'),
  body('shippingAddressId')
    .optional()
    .isMongoId()
    .withMessage('Invalid shipping address ID'),
  // For new addresses
  body('billingAddress.firstName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Billing first name is required'),
  body('billingAddress.email')
    .optional()
    .isEmail()
    .withMessage('Valid billing email is required'),
  body('shippingAddress.method')
    .optional()
    .isIn(['standard', 'express', 'overnight'])
    .withMessage('Invalid shipping method')
];

const refundValidation = [
  param('orderId')
    .isMongoId()
    .withMessage('Invalid order ID'),
  body('amount')
    .optional()
    .isFloat({ min: 0.01 })
    .withMessage('Refund amount must be greater than 0'),
  body('reason')
    .optional()
    .isIn(['duplicate', 'fraudulent', 'requested_by_customer'])
    .withMessage('Invalid refund reason')
];

// Payment routes
router.post('/create-intent/order', createPaymentIntentValidation, validate, createOrderPaymentIntent);
router.post('/create-intent/cart', createPaymentIntentValidation, validate, createCartPaymentIntent);
router.post('/confirm-payment', confirmPaymentValidation, validate, confirmPaymentAndCreateOrder);

// Payment methods management
router.get('/methods', getPaymentMethods);
router.post('/setup-intent', createPaymentMethodSetup);
router.delete('/methods/:paymentMethodId', removePaymentMethod);
router.put('/methods/:paymentMethodId', updatePaymentMethodDetails);

// Advanced payment features
router.post('/pay-with-saved-method', payWithSavedMethod);
router.post('/retry-payment/:orderId', retryFailedPayment);

// Refund routes
router.post('/refund/:orderId', refundValidation, validate, processRefund);

// Admin only routes
router.post('/admin/refund/:orderId', authorize('admin'), refundValidation, validate, processRefund);
router.get('/admin/analytics', authorize('admin'), getPaymentAnalytics);

export default router;