import multer from 'multer';
import sharp from 'sharp';
import { AppError } from '../utils/AppError.js';
import { uploadImageBuffer } from '../config/cloudinary.js';

// Configure multer for memory storage
const multerStorage = multer.memoryStorage();

// File filter function
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image! Please upload only images.', 400), false);
  }
};

// Create multer upload middleware
const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 10 // Maximum 10 files
  }
});

// Middleware for single image upload
export const uploadSingle = (fieldName) => upload.single(fieldName);

// Middleware for multiple image upload
export const uploadMultiple = (fieldName, maxCount = 5) => upload.array(fieldName, maxCount);

// Middleware for mixed uploads (avatar + product images)
export const uploadFields = (fields) => upload.fields(fields);

// Process and upload single image
export const processAndUploadSingle = (folder, transformation = {}) => {
  return async (req, res, next) => {
    try {
      if (!req.file) {
        return next();
      }

      // Process image with Sharp
      const processedBuffer = await sharp(req.file.buffer)
        .resize(transformation.width || 800, transformation.height || 800, {
          fit: 'cover',
          position: 'center'
        })
        .jpeg({ quality: 90 })
        .toBuffer();

      // Upload to cloud storage
      const result = await uploadImageBuffer(processedBuffer, folder, transformation);

      // Add image info to request
      req.uploadedImage = {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes
      };

      next();
    } catch (error) {
      next(new AppError('Error processing image', 500));
    }
  };
};

// Process and upload multiple images
export const processAndUploadMultiple = (folder, transformation = {}) => {
  return async (req, res, next) => {
    try {
      if (!req.files || req.files.length === 0) {
        return next();
      }

      const uploadPromises = req.files.map(async (file, index) => {
        // Process image with Sharp
        const processedBuffer = await sharp(file.buffer)
          .resize(transformation.width || 800, transformation.height || 800, {
            fit: 'cover',
            position: 'center'
          })
          .jpeg({ quality: 90 })
          .toBuffer();

        // Upload to cloud storage
        const result = await uploadImageBuffer(processedBuffer, folder, transformation);

        return {
          url: result.secure_url,
          publicId: result.public_id,
          alt: `Product image ${index + 1}`,
          isPrimary: index === 0,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes
        };
      });

      // Wait for all uploads to complete
      req.uploadedImages = await Promise.all(uploadPromises);

      next();
    } catch (error) {
      next(new AppError('Error processing images', 500));
    }
  };
};

// Middleware to handle upload errors
export const handleUploadError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('File too large. Maximum size is 5MB.', 400));
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return next(new AppError('Too many files. Maximum is 10 files.', 400));
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(new AppError('Unexpected field name for file upload.', 400));
    }
  }
  next(error);
};

// Resize image utility
export const resizeImage = async (buffer, width, height, quality = 90) => {
  return await sharp(buffer)
    .resize(width, height, {
      fit: 'cover',
      position: 'center'
    })
    .jpeg({ quality })
    .toBuffer();
};

// Generate thumbnail
export const generateThumbnail = async (buffer, size = 300) => {
  return await sharp(buffer)
    .resize(size, size, {
      fit: 'cover',
      position: 'center'
    })
    .jpeg({ quality: 80 })
    .toBuffer();
};