import express from 'express';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  getUserStats
} from '../controllers/userController.js';

const router = express.Router();

// All user management routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// Validation rules
const userIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid user ID')
];

const updateUserValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('role')
    .optional()
    .isIn(['customer', 'admin'])
    .withMessage('Role must be either customer or admin'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean value')
];

// Routes
router.get('/', getUsers);
router.get('/stats', getUserStats);
router.get('/:id', userIdValidation, validate, getUser);
router.put('/:id', userIdValidation, updateUserValidation, validate, updateUser);
router.delete('/:id', userIdValidation, validate, deleteUser);

export default router;