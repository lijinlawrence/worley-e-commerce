import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { paginate, createPaginationInfo, calculateTax, calculateShipping } from '../utils/helpers.js';
import { sendEmail } from '../services/emailService.js';
import User from '../models/User.js';

// Create new order
export const createOrder = async (req, res, next) => {
  try {
    const {
      items,
      billingAddressId,
      shippingAddressId,
      billingAddress, // For guest checkout or new address
      shippingAddress, // For guest checkout or new address
      payment,
      notes
    } = req.body;
    
    const userId = req.user.id;
    const user = await User.findById(userId);
    
    // Handle billing address
    let billingData;
    if (billingAddressId) {
      const savedAddress = user.addresses.id(billingAddressId);
      if (!savedAddress || savedAddress.type !== 'billing') {
        return next(new AppError('Invalid billing address', 400));
      }
      billingData = {
        addressId: billingAddressId,
        addressSnapshot: {
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          street: savedAddress.street,
          city: savedAddress.city,
          state: savedAddress.state,
          postalCode: savedAddress.postalCode,
          country: savedAddress.country
        }
      };
    } else if (billingAddress) {
      billingData = {
        addressId: null,
        addressSnapshot: billingAddress
      };
    } else {
      return next(new AppError('Billing address is required', 400));
    }
    
    // Handle shipping address
    let shippingData;
    if (shippingAddressId) {
      const savedAddress = user.addresses.id(shippingAddressId);
      if (!savedAddress || savedAddress.type !== 'shipping') {
        return next(new AppError('Invalid shipping address', 400));
      }
      shippingData = {
        addressId: shippingAddressId,
        addressSnapshot: {
          firstName: user.firstName,
          lastName: user.lastName,
          street: savedAddress.street,
          city: savedAddress.city,
          state: savedAddress.state,
          postalCode: savedAddress.postalCode,
          country: savedAddress.country
        },
        method: shippingAddress?.method || 'standard',
        cost: 0,
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      };
    } else if (shippingAddress) {
      shippingData = {
        addressId: null,
        addressSnapshot: {
          firstName: shippingAddress.firstName,
          lastName: shippingAddress.lastName,
          street: shippingAddress.street,
          city: shippingAddress.city,
          state: shippingAddress.state,
          postalCode: shippingAddress.postalCode,
          country: shippingAddress.country
        },
        method: shippingAddress.method || 'standard',
        cost: 0,
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      };
    } else {
      return next(new AppError('Shipping address is required', 400));
    }
    
    // Validate and process order items
    const orderItems = [];
    let subtotal = 0;
    
    for (const item of items) {
      const product = await Product.findById(item.product);
      
      if (!product) {
        return next(new AppError(`Product with ID ${item.product} not found`, 404));
      }
      
      if (!product.isActive) {
        return next(new AppError(`Product ${product.name} is not available`, 400));
      }
      
      // Check stock
      if (product.inventory.trackQuantity && product.inventory.quantity < item.quantity) {
        return next(new AppError(`Insufficient stock for ${product.name}`, 400));
      }
      
      const itemPrice = product.discountedPrice || product.price;
      const itemTotal = itemPrice * item.quantity;
      
      orderItems.push({
        product: product._id,
        productSnapshot: {
          name: product.name,
          price: itemPrice,
          image: product.images[0]?.url,
          sku: product.sku
        },
        quantity: item.quantity,
        price: itemPrice,
        total: itemTotal
      });
      
      subtotal += itemTotal;
      
      // Update product inventory
      if (product.inventory.trackQuantity) {
        product.inventory.quantity -= item.quantity;
        await product.save();
      }
    }
    
    // Calculate totals
    const tax = calculateTax(subtotal);
    const shippingCost = calculateShipping(1, shippingData.method);
    shippingData.cost = shippingCost;
    const total = subtotal + tax + shippingCost;
    
    // Create order
    const order = await Order.create({
      user: userId,
      items: orderItems,
      billing: billingData,
      shipping: shippingData,
      pricing: {
        subtotal,
        tax,
        shipping: shippingCost,
        total
      },
      payment,
      notes: notes || {},
      timeline: [{
        status: 'pending',
        timestamp: new Date(),
        note: 'Order created'
      }]
    });
    
    // Clear user's cart
    await Cart.findOneAndUpdate(
      { user: userId },
      { $set: { items: [], totalItems: 0, totalAmount: 0 } }
    );
    
    // Send order confirmation email
    try {
      await sendEmail({
        to: billingData.addressSnapshot.email,
        template: 'order-confirmation',
        data: {
          customerName: `${billingData.addressSnapshot.firstName} ${billingData.addressSnapshot.lastName}`,
          orderNumber: order.orderNumber,
          orderDate: order.createdAt.toLocaleDateString(),
          total: total.toFixed(2)
        }
      });
    } catch (emailError) {
      console.error('Failed to send order confirmation email:', emailError);
    }
    
    // Schedule payment reminder if payment is still pending after 1 hour
    setTimeout(async () => {
      try {
        const pendingOrder = await Order.findById(order._id);
        if (pendingOrder && pendingOrder.payment.status === 'pending') {
          await sendEmail({
            to: billingData.addressSnapshot.email,
            template: 'payment-reminder',
            data: {
              customerName: `${billingData.addressSnapshot.firstName} ${billingData.addressSnapshot.lastName}`,
              orderNumber: pendingOrder.orderNumber,
              amount: pendingOrder.pricing.total.toFixed(2),
              orderDate: pendingOrder.createdAt.toLocaleDateString(),
              paymentUrl: `${process.env.CLIENT_URL}/orders/${pendingOrder._id}/payment`
            }
          });
        }
      } catch (error) {
        console.error('Failed to send payment reminder:', error);
      }
    }, 60 * 60 * 1000); // 1 hour
    
    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        order
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get all orders (admin only)
export const getOrders = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      paymentStatus,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;
    
    // Build filter
    const filter = {};
    if (status) filter.status = status;
    if (paymentStatus) filter['payment.status'] = paymentStatus;
    
    const { skip, limit: pageLimit } = paginate(page, limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    const orders = await Order
      .find(filter)
      .populate('user', 'firstName lastName email')
      .sort(sortOptions)
      .skip(skip)
      .limit(pageLimit);
    
    const total = await Order.countDocuments(filter);
    const pagination = createPaginationInfo(total, parseInt(page), pageLimit);
    
    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get single order
export const getOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    
    let query = { _id: id };
    
    // Non-admin users can only see their own orders
    if (userRole !== 'admin') {
      query.user = userId;
    }
    
    const order = await Order.findOne(query)
      .populate('user', 'firstName lastName email')
      .populate('items.product', 'name images');
    
    if (!order) {
      return next(new AppError('Order not found', 404));
    }
    
    res.status(200).json({
      success: true,
      data: {
        order
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get orders by user
export const getOrdersByUser = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;
    
    const userId = req.user.id;
    
    const filter = { user: userId };
    if (status) filter.status = status;
    
    const { skip, limit: pageLimit } = paginate(page, limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    const orders = await Order
      .find(filter)
      .populate('items.product', 'name images')
      .sort(sortOptions)
      .skip(skip)
      .limit(pageLimit);
    
    const total = await Order.countDocuments(filter);
    const pagination = createPaginationInfo(total, parseInt(page), pageLimit);
    
    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update order status (admin only)
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;
    
    const order = await Order.findById(id).populate('user', 'firstName lastName email');
    
    if (!order) {
      return next(new AppError('Order not found', 404));
    }
    
    // Add timeline entry
    order.addTimelineEntry(status, note, req.user.id);
    
    // Update specific fields based on status
    if (status === 'shipped') {
      order.tracking.shippedAt = new Date();
    } else if (status === 'delivered') {
      order.tracking.deliveredAt = new Date();
    } else if (status === 'cancelled') {
      // Restore inventory
      for (const item of order.items) {
        const product = await Product.findById(item.product);
        if (product && product.inventory.trackQuantity) {
          product.inventory.quantity += item.quantity;
          await product.save();
        }
      }
    }
    
    await order.save();
    
    // Send status update email
    try {
      if (status === 'shipped' && order.tracking.trackingNumber) {
        await sendEmail({
          to: order.billing.email,
          template: 'order-shipped',
          data: {
            customerName: `${order.billing.firstName} ${order.billing.lastName}`,
            orderNumber: order.orderNumber,
            trackingNumber: order.tracking.trackingNumber,
            carrier: order.tracking.carrier,
            estimatedDelivery: order.shipping.estimatedDelivery?.toLocaleDateString(),
            trackingUrl: order.tracking.trackingUrl
          }
        });
      }
    } catch (emailError) {
      console.error('Failed to send order status email:', emailError);
    }
    
    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      data: {
        order
      }
    });
  } catch (error) {
    next(error);
  }
};

// Cancel order
export const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const order = await Order.findOne({ _id: id, user: userId });
    
    if (!order) {
      return next(new AppError('Order not found', 404));
    }
    
    // Check if order can be cancelled
    if (!['pending', 'confirmed'].includes(order.status)) {
      return next(new AppError('Order cannot be cancelled at this stage', 400));
    }
    
    // Update order status
    order.addTimelineEntry('cancelled', 'Cancelled by customer', userId);
    
    // Restore inventory
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product && product.inventory.trackQuantity) {
        product.inventory.quantity += item.quantity;
        await product.save();
      }
    }
    
    await order.save();
    
    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: {
        order
      }
    });
  } catch (error) {
    next(error);
  }
};