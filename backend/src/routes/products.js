import express from 'express';
import { body, param, query } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect, optionalAuth, authorize } from '../middleware/auth.js';
import {
  uploadMultiple,
  processAndUploadMultiple,
  handleUploadError
} from '../middleware/upload.js';
import {
  getProducts,
  getProduct,
  getProductsByCategory,
  getFeaturedProducts,
  searchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleProductStatus,
  getProductStats,
  addReview,
  updateReview,
  deleteReview,
  getCategories,
  getBrands,
  uploadProductImages,
  deleteProductImage
} from '../controllers/productController.js';

const router = express.Router();

// Validation rules
const createProductValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Product name must be between 2 and 100 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Product description is required')
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('category')
    .isIn([
      'electronics',
      'clothing',
      'books',
      'home-garden',
      'sports',
      'beauty',
      'toys',
      'automotive',
      'health',
      'food-beverages'
    ])
    .withMessage('Invalid category'),
  body('subCategory')
    .trim()
    .notEmpty()
    .withMessage('Sub-category is required'),
  body('brand')
    .trim()
    .notEmpty()
    .withMessage('Brand is required'),
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array'),
  body('images.*.url')
    .optional()
    .isURL()
    .withMessage('Image URL must be valid'),
  body('images.*.alt')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Image alt text is required'),
  body('inventory.quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Inventory quantity must be a non-negative integer'),
  body('inventory.lowStockThreshold')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Low stock threshold must be a non-negative integer')
];

const updateProductValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Product name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('category')
    .optional()
    .isIn([
      'electronics',
      'clothing',
      'books',
      'home-garden',
      'sports',
      'beauty',
      'toys',
      'automotive',
      'health',
      'food-beverages'
    ])
    .withMessage('Invalid category'),
  body('inventory.quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Inventory quantity must be a non-negative integer')
];

const reviewValidation = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('comment')
    .trim()
    .notEmpty()
    .withMessage('Review comment is required')
    .isLength({ min: 10, max: 500 })
    .withMessage('Review comment must be between 10 and 500 characters')
];

const productIdValidation = [
  param('id')
    .notEmpty()
    .withMessage('Product ID is required')
];

const reviewIdValidation = [
  param('reviewId')
    .isMongoId()
    .withMessage('Invalid review ID')
];

// Public routes
router.get('/', getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/categories', getCategories);
router.get('/brands', getBrands);
router.get('/search', searchProducts);
router.get('/category/:category', getProductsByCategory);
router.get('/:id', productIdValidation, validate, optionalAuth, getProduct);

// Admin routes for product management
router.post('/', 
  protect, 
  authorize('admin'), 
  uploadMultiple('images', 5),
  processAndUploadMultiple('products', { width: 800, height: 800 }),
  handleUploadError,
  createProductValidation, 
  validate, 
  createProduct
);

router.put('/:id', 
  protect, 
  authorize('admin'), 
  uploadMultiple('images', 5),
  processAndUploadMultiple('products', { width: 800, height: 800 }),
  handleUploadError,
  productIdValidation, 
  updateProductValidation, 
  validate, 
  updateProduct
);

router.delete('/:id', protect, authorize('admin'), productIdValidation, validate, deleteProduct);
router.patch('/:id/toggle-status', protect, authorize('admin'), productIdValidation, validate, toggleProductStatus);
router.get('/admin/stats', protect, authorize('admin'), getProductStats);

// Image management routes
router.post('/:id/images',
  protect,
  authorize('admin'),
  uploadMultiple('images', 5),
  processAndUploadMultiple('products', { width: 800, height: 800 }),
  handleUploadError,
  productIdValidation,
  validate,
  uploadProductImages
);

router.delete('/:id/images/:imageId',
  protect,
  authorize('admin'),
  productIdValidation,
  validate,
  deleteProductImage
);

// Protected routes (reviews) - require authentication
router.post('/:id/reviews', 
  protect,
  productIdValidation, 
  reviewValidation, 
  validate, 
  addReview
);

router.put('/:id/reviews/:reviewId', 
  protect,
  productIdValidation, 
  reviewIdValidation, 
  reviewValidation, 
  validate, 
  updateReview
);

router.delete('/:id/reviews/:reviewId', 
  protect,
  productIdValidation, 
  reviewIdValidation, 
  validate, 
  deleteReview
);

export default router;