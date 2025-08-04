import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';

// Get user's cart
export const getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user.id })
      .populate('items.product', 'name price images inventory.quantity stockStatus');

    if (!cart) {
      cart = await Cart.create({ user: req.user.id, items: [] });
    }

    res.status(200).json({
      success: true,
      data: {
        cart
      }
    });
  } catch (error) {
    next(error);
  }
};

// Add item to cart
export const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const userId = req.user.id;

    // Check if product exists and is available
    const product = await Product.findById(productId);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    if (!product.isActive) {
      return next(new AppError('Product is not available', 400));
    }

    // Check stock availability
    if (product.inventory.trackQuantity && product.inventory.quantity < quantity) {
      return next(new AppError('Insufficient stock available', 400));
    }

    // Find or create cart
    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = new Cart({ user: userId, items: [] });
    }

    // Check if item already exists in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.product.toString() === productId
    );

    if (existingItemIndex > -1) {
      // Update existing item
      const newQuantity = cart.items[existingItemIndex].quantity + quantity;
      
      // Check total quantity against stock
      if (product.inventory.trackQuantity && product.inventory.quantity < newQuantity) {
        return next(new AppError('Cannot add more items. Insufficient stock available', 400));
      }
      
      cart.items[existingItemIndex].quantity = newQuantity;
      cart.items[existingItemIndex].addedAt = Date.now();
    } else {
      // Add new item
      cart.items.push({
        product: productId,
        quantity,
        price: product.discountedPrice || product.price
      });
    }

    await cart.save();

    // Populate and return updated cart
    await cart.populate('items.product', 'name price images inventory.quantity stockStatus');

    res.status(200).json({
      success: true,
      message: 'Item added to cart successfully',
      data: {
        cart
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update cart item quantity
export const updateCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    // Check if product exists
    const product = await Product.findById(productId);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    // Check stock availability
    if (product.inventory.trackQuantity && product.inventory.quantity < quantity) {
      return next(new AppError('Insufficient stock available', 400));
    }

    // Find cart
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return next(new AppError('Cart not found', 404));
    }

    // Update item quantity
    const updated = cart.updateItemQuantity(productId, quantity);
    if (!updated) {
      return next(new AppError('Item not found in cart', 404));
    }

    await cart.save();

    // Populate and return updated cart
    await cart.populate('items.product', 'name price images inventory.quantity stockStatus');

    res.status(200).json({
      success: true,
      message: 'Cart updated successfully',
      data: {
        cart
      }
    });
  } catch (error) {
    next(error);
  }
};

// Remove item from cart
export const removeFromCart = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const userId = req.user.id;

    // Find cart
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return next(new AppError('Cart not found', 404));
    }

    // Remove item
    const removed = cart.removeItem(productId);
    if (!removed) {
      return next(new AppError('Item not found in cart', 404));
    }

    await cart.save();

    // Populate and return updated cart
    await cart.populate('items.product', 'name price images inventory.quantity stockStatus');

    res.status(200).json({
      success: true,
      message: 'Item removed from cart successfully',
      data: {
        cart
      }
    });
  } catch (error) {
    next(error);
  }
};

// Clear cart
export const clearCart = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return next(new AppError('Cart not found', 404));
    }

    cart.clearCart();
    await cart.save();

    res.status(200).json({
      success: true,
      message: 'Cart cleared successfully',
      data: {
        cart
      }
    });
  } catch (error) {
    next(error);
  }
};