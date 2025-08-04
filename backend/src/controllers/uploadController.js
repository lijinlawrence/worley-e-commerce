import { AppError } from '../utils/AppError.js';
import { deleteImage } from '../config/cloudinary.js';

// Upload single image (generic endpoint)
export const uploadImage = async (req, res, next) => {
  try {
    if (!req.uploadedImage) {
      return next(new AppError('No image uploaded', 400));
    }

    res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      data: {
        image: req.uploadedImage
      }
    });
  } catch (error) {
    next(error);
  }
};

// Upload multiple images (generic endpoint)
export const uploadImages = async (req, res, next) => {
  try {
    if (!req.uploadedImages || req.uploadedImages.length === 0) {
      return next(new AppError('No images uploaded', 400));
    }

    res.status(200).json({
      success: true,
      message: `${req.uploadedImages.length} images uploaded successfully`,
      data: {
        images: req.uploadedImages
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete image
export const deleteUploadedImage = async (req, res, next) => {
  try {
    const { publicId } = req.params;

    if (!publicId) {
      return next(new AppError('Public ID is required', 400));
    }

    const result = await deleteImage(publicId);

    if (result.result === 'not found') {
      return next(new AppError('Image not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Image deleted successfully',
      data: {
        result
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get image info
export const getImageInfo = async (req, res, next) => {
  try {
    const { publicId } = req.params;

    // This would typically fetch from your database
    // For now, we'll return a placeholder response
    res.status(200).json({
      success: true,
      message: 'Image info retrieved successfully',
      data: {
        publicId,
        // Add more image metadata as needed
      }
    });
  } catch (error) {
    next(error);
  }
};