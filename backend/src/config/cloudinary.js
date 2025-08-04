import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Create storage configuration for different image types
export const createCloudinaryStorage = (folder, transformation = {}) => {
  return new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: `ecommerce/${folder}`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [
        { quality: 'auto:good' },
        { fetch_format: 'auto' },
        ...Object.entries(transformation).map(([key, value]) => ({ [key]: value }))
      ]
    }
  });
};

// Storage for product images
export const productImageStorage = createCloudinaryStorage('products', {
  width: 800,
  height: 800,
  crop: 'fill'
});

// Storage for user avatars
export const avatarStorage = createCloudinaryStorage('avatars', {
  width: 200,
  height: 200,
  crop: 'fill',
  gravity: 'face'
});

// Storage for thumbnails
export const thumbnailStorage = createCloudinaryStorage('thumbnails', {
  width: 300,
  height: 300,
  crop: 'fill'
});

// Delete image from Cloudinary
export const deleteImage = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error('Error deleting image from Cloudinary:', error);
    throw error;
  }
};

// Upload image buffer to Cloudinary
export const uploadImageBuffer = async (buffer, folder, transformation = {}) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `ecommerce/${folder}`,
        transformation: [
          { quality: 'auto:good' },
          { fetch_format: 'auto' },
          ...Object.entries(transformation).map(([key, value]) => ({ [key]: value }))
        ]
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      }
    );
    uploadStream.end(buffer);
  });
};

export default cloudinary;