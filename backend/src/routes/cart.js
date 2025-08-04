import express from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect } from '../middleware/auth.js';
import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart
} from '../controllers/cartController.js';

const router = express.Router();

// All cart routes require authentication
router.use(protect);

// Validation rules
const addToCartValidation = [
  body('productId')
    .isMongoId()
    .withMessage('Invalid product ID'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1')
];

const updateCartValidation = [
  param('productId')
    .isMongoId()
    .withMessage('Invalid product ID'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1')
];

const removeFromCartValidation = [
  param('productId')
    .isMongoId()
    .withMessage('Invalid product ID')
];

// Routes
router.get('/', getCart);
router.post('/add', addToCartValidation, validate, addToCart);
router.put('/update/:productId', updateCartValidation, validate, updateCartItem);
router.delete('/remove/:productId', removeFromCartValidation, validate, removeFromCart);
router.delete('/clear', clearCart);

export default router;