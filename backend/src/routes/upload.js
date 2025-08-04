import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import {
  uploadSingle,
  uploadMultiple,
  processAndUploadSingle,
  processAndUploadMultiple,
  handleUploadError
} from '../middleware/upload.js';
import {
  uploadImage,
  uploadImages,
  deleteUploadedImage,
  getImageInfo
} from '../controllers/uploadController.js';

const router = express.Router();

// All upload routes require authentication
router.use(protect);

// Single image upload (generic)
router.post('/image',
  uploadSingle('image'),
  processAndUploadSingle('general'),
  handleUploadError,
  uploadImage
);

// Multiple images upload (generic)
router.post('/images',
  uploadMultiple('images', 10),
  processAndUploadMultiple('general'),
  handleUploadError,
  uploadImages
);

// Product images upload
router.post('/product-images',
  authorize('admin'),
  uploadMultiple('images', 5),
  processAndUploadMultiple('products', { width: 800, height: 800 }),
  handleUploadError,
  uploadImages
);

// Avatar upload
router.post('/avatar',
  uploadSingle('avatar'),
  processAndUploadSingle('avatars', { width: 200, height: 200 }),
  handleUploadError,
  uploadImage
);

// Delete image
router.delete('/image/:publicId', authorize('admin'), deleteUploadedImage);

// Get image info
router.get('/image/:publicId', getImageInfo);

export default router;