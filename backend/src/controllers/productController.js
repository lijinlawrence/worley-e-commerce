import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { paginate, createPaginationInfo, generateSlug, generateSKU } from '../utils/helpers.js';
import { deleteImage } from '../config/cloudinary.js';

// Get all products with filtering, sorting, and pagination
export const getProducts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      subCategory,
      brand,
      minPrice,
      maxPrice,
      rating,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
      inStock,
      featured
    } = req.query;

    // Build filter object
    const filter = { isActive: true };

    if (category) filter.category = category;
    if (subCategory) filter.subCategory = subCategory;
    if (brand) filter.brand = new RegExp(brand, 'i');
    if (featured !== undefined) filter.isFeatured = featured === 'true';
    
    // Price range filter
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }
    
    // Rating filter
    if (rating) {
      filter['rating.average'] = { $gte: parseFloat(rating) };
    }
    
    // Stock filter
    if (inStock === 'true') {
      filter['inventory.quantity'] = { $gt: 0 };
    }
    
    // Search filter
    if (search) {
      filter.$or = [
        { name: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    // Pagination
    const { skip, limit: pageLimit } = paginate(page, limit);

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query
    const products = await Product
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(pageLimit)
      .select('-reviews')
      .lean();

    // Get total count for pagination
    const total = await Product.countDocuments(filter);

    // Create pagination info
    const pagination = createPaginationInfo(total, parseInt(page), pageLimit);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get single product by ID or slug
export const getProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Try to find by ID first, then by slug
    let product = await Product.findById(id).populate('reviews.user', 'firstName lastName avatar');
    
    if (!product) {
      product = await Product.findOne({ 'seo.slug': id }).populate('reviews.user', 'firstName lastName avatar');
    }
    
    if (!product) {
      return next(new AppError('Product not found', 404));
    }
    
    if (!product.isActive) {
      return next(new AppError('Product is not available', 404));
    }

    res.status(200).json({
      success: true,
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get products by category
export const getProductsByCategory = async (req, res, next) => {
  try {
    const { category } = req.params;
    const { page = 1, limit = 12, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    const filter = { 
      category: category.toLowerCase(), 
      isActive: true 
    };

    const { skip, limit: pageLimit } = paginate(page, limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const products = await Product
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(pageLimit)
      .select('-reviews')
      .lean();

    const total = await Product.countDocuments(filter);
    const pagination = createPaginationInfo(total, parseInt(page), pageLimit);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination,
        category
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get featured products
export const getFeaturedProducts = async (req, res, next) => {
  try {
    const { limit = 8 } = req.query;

    const products = await Product
      .find({ isFeatured: true, isActive: true })
      .sort({ 'rating.average': -1, createdAt: -1 })
      .limit(parseInt(limit))
      .select('-reviews')
      .lean();

    res.status(200).json({
      success: true,
      data: {
        products
      }
    });
  } catch (error) {
    next(error);
  }
};

// Search products
export const searchProducts = async (req, res, next) => {
  try {
    const { q, page = 1, limit = 12 } = req.query;
    
    if (!q || q.trim().length < 2) {
      return next(new AppError('Search query must be at least 2 characters long', 400));
    }

    const searchRegex = new RegExp(q.trim(), 'i');
    
    const filter = {
      isActive: true,
      $or: [
        { name: searchRegex },
        { description: searchRegex },
        { tags: { $in: [searchRegex] } },
        { brand: searchRegex }
      ]
    };

    const { skip, limit: pageLimit } = paginate(page, limit);

    const products = await Product
      .find(filter)
      .sort({ 'rating.average': -1, createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .select('-reviews')
      .lean();

    const total = await Product.countDocuments(filter);
    const pagination = createPaginationInfo(total, parseInt(page), pageLimit);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination,
        searchQuery: q.trim()
      }
    });
  } catch (error) {
    next(error);
  }
};

// Add product review
export const addReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    if (!rating || !comment) {
      return next(new AppError('Rating and comment are required', 400));
    }

    if (rating < 1 || rating > 5) {
      return next(new AppError('Rating must be between 1 and 5', 400));
    }

    const product = await Product.findById(id);
    
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    // Check if user already reviewed this product
    const existingReview = product.reviews.find(
      review => review.user.toString() === userId
    );

    if (existingReview) {
      return next(new AppError('You have already reviewed this product', 400));
    }

    // Add review
    product.reviews.push({
      user: userId,
      rating: parseInt(rating),
      comment: comment.trim()
    });

    await product.save();

    // Populate the new review
    await product.populate('reviews.user', 'firstName lastName avatar');

    res.status(201).json({
      success: true,
      message: 'Review added successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update product review
export const updateReview = async (req, res, next) => {
  try {
    const { id, reviewId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    const product = await Product.findById(id);
    
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    const review = product.reviews.id(reviewId);
    
    if (!review) {
      return next(new AppError('Review not found', 404));
    }

    // Check if the review belongs to the current user
    if (review.user.toString() !== userId) {
      return next(new AppError('You can only update your own reviews', 403));
    }

    // Update review
    if (rating) review.rating = parseInt(rating);
    if (comment) review.comment = comment.trim();

    await product.save();

    res.status(200).json({
      success: true,
      message: 'Review updated successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete product review
export const deleteReview = async (req, res, next) => {
  try {
    const { id, reviewId } = req.params;
    const userId = req.user.id;

    const product = await Product.findById(id);
    
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    const reviewIndex = product.reviews.findIndex(
      review => review._id.toString() === reviewId
    );
    
    if (reviewIndex === -1) {
      return next(new AppError('Review not found', 404));
    }

    const review = product.reviews[reviewIndex];
    
    // Check if the review belongs to the current user or user is admin
    if (review.user.toString() !== userId && req.user.role !== 'admin') {
      return next(new AppError('You can only delete your own reviews', 403));
    }

    // Remove review
    product.reviews.splice(reviewIndex, 1);
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Create product (admin only)
export const createProduct = async (req, res, next) => {
  try {
    // Handle uploaded images
    let productImages = [];
    if (req.uploadedImages && req.uploadedImages.length > 0) {
      productImages = req.uploadedImages;
    } else if (req.body.images) {
      // Handle images from JSON (for API testing)
      productImages = req.body.images;
    }

    const {
      name,
      description,
      price,
      originalPrice,
      category,
      subCategory,
      brand,
      sku,
      inventory,
      specifications,
      dimensions,
      tags,
      discount,
      seo
    } = req.body;

    // Generate SKU if not provided
    const productSKU = sku || generateSKU(name, category);

    // Generate slug if not provided
    const slug = seo?.slug || generateSlug(name);

    // Check if SKU already exists
    const existingSKU = await Product.findOne({ sku: productSKU });
    if (existingSKU) {
      return next(new AppError('Product with this SKU already exists', 409));
    }

    // Check if slug already exists
    const existingSlug = await Product.findOne({ 'seo.slug': slug });
    if (existingSlug) {
      return next(new AppError('Product with this slug already exists', 409));
    }

    const product = await Product.create({
      name,
      description,
      price,
      originalPrice,
      category,
      subCategory,
      brand,
      sku: productSKU,
      images: productImages,
      inventory: {
        quantity: inventory?.quantity || 0,
        lowStockThreshold: inventory?.lowStockThreshold || 10,
        trackQuantity: inventory?.trackQuantity !== false
      },
      specifications: specifications || {},
      dimensions: dimensions || {},
      tags: tags || [],
      discount: discount || {},
      seo: {
        metaTitle: seo?.metaTitle || name,
        metaDescription: seo?.metaDescription || description.substring(0, 160),
        slug
      }
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update product (admin only)
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    let updates = { ...req.body };

    // Handle uploaded images
    if (req.uploadedImages && req.uploadedImages.length > 0) {
      // Get existing product to manage old images
      const existingProduct = await Product.findById(id);
      if (existingProduct && existingProduct.images.length > 0) {
        // Delete old images from cloud storage
        const deletePromises = existingProduct.images.map(img => {
          if (img.publicId) {
            return deleteImage(img.publicId).catch(err => 
              console.error('Error deleting old image:', err)
            );
          }
        });
        await Promise.allSettled(deletePromises);
      }
      
      updates.images = req.uploadedImages;
    }

    // If updating SKU, check for duplicates
    if (updates.sku) {
      const existingSKU = await Product.findOne({ 
        sku: updates.sku, 
        _id: { $ne: id } 
      });
      if (existingSKU) {
        return next(new AppError('Product with this SKU already exists', 409));
      }
    }

    // If updating slug, check for duplicates
    if (updates.seo?.slug) {
      const existingSlug = await Product.findOne({ 
        'seo.slug': updates.seo.slug, 
        _id: { $ne: id } 
      });
      if (existingSlug) {
        return next(new AppError('Product with this slug already exists', 409));
      }
    }

    const product = await Product.findByIdAndUpdate(
      id,
      updates,
      {
        new: true,
        runValidators: true
      }
    );

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete product (admin only)
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    // Delete associated images from cloud storage
    if (product.images && product.images.length > 0) {
      const deletePromises = product.images.map(img => {
        if (img.publicId) {
          return deleteImage(img.publicId).catch(err => 
            console.error('Error deleting product image:', err)
          );
        }
      });
      await Promise.allSettled(deletePromises);
    }

    // Delete the product
    await Product.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Toggle product status (admin only)
export const toggleProductStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    product.isActive = !product.isActive;
    await product.save();

    res.status(200).json({
      success: true,
      message: `Product ${product.isActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get product statistics (admin only)
export const getProductStats = async (req, res, next) => {
  try {
    const totalProducts = await Product.countDocuments();
    const activeProducts = await Product.countDocuments({ isActive: true });
    const featuredProducts = await Product.countDocuments({ isFeatured: true });
    const outOfStockProducts = await Product.countDocuments({ 
      'inventory.quantity': 0,
      'inventory.trackQuantity': true
    });
    const lowStockProducts = await Product.countDocuments({
      $expr: {
        $and: [
          { $eq: ['$inventory.trackQuantity', true] },
          { $lte: ['$inventory.quantity', '$inventory.lowStockThreshold'] },
          { $gt: ['$inventory.quantity', 0] }
        ]
      }
    });

    // Category distribution
    const categoryStats = await Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          averagePrice: { $avg: '$price' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // Price range distribution
    const priceRanges = await Product.aggregate([
      { $match: { isActive: true } },
      {
        $bucket: {
          groupBy: '$price',
          boundaries: [0, 25, 50, 100, 250, 500, 1000, Infinity],
          default: 'Other',
          output: {
            count: { $sum: 1 },
            products: { $push: '$name' }
          }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalProducts,
          activeProducts,
          featuredProducts,
          outOfStockProducts,
          lowStockProducts
        },
        categoryStats,
        priceRanges
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get product categories
export const getCategories = async (req, res, next) => {
  try {
    const categories = await Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: {
            category: '$category',
            subCategory: '$subCategory'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.category',
          subCategories: {
            $push: {
              name: '$_id.subCategory',
              count: '$count'
            }
          },
          totalCount: { $sum: '$count' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        categories
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get product brands
export const getBrands = async (req, res, next) => {
  try {
    const brands = await Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$brand',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        brands: brands.map(brand => ({
          name: brand._id,
          count: brand.count
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

// Upload product images
export const uploadProductImages = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    if (!req.uploadedImages || req.uploadedImages.length === 0) {
      return next(new AppError('No images uploaded', 400));
    }

    // Add new images to existing ones
    product.images.push(...req.uploadedImages);
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Product images uploaded successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete product image
export const deleteProductImage = async (req, res, next) => {
  try {
    const { id, imageId } = req.params;

    const product = await Product.findById(id);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    const imageIndex = product.images.findIndex(
      img => img._id.toString() === imageId
    );

    if (imageIndex === -1) {
      return next(new AppError('Image not found', 404));
    }

    const imageToDelete = product.images[imageIndex];

    // Delete from cloud storage
    if (imageToDelete.publicId) {
      try {
        await deleteImage(imageToDelete.publicId);
      } catch (error) {
        console.error('Error deleting image from cloud storage:', error);
      }
    }

    // Remove from product
    product.images.splice(imageIndex, 1);
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Product image deleted successfully',
      data: {
        product
      }
    });
  } catch (error) {
    next(error);
  }
};