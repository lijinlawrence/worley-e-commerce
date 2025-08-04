import {
  createPaymentIntent,
  confirmPaymentIntent,
  retrievePaymentIntent,
  createCustomer,
  createRefund,
  verifyWebhookSignature,
  createSetupIntent,
  listCustomerPaymentMethods,
  detachPaymentMethod,
  updatePaymentMethod,
  createPaymentIntentWithSavedMethod,
  getPaymentMethod
} from '../services/paymentService.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { calculateTax, calculateShipping } from '../utils/helpers.js';
import { sendEmail } from '../services/emailService.js';

// Create payment intent for order
export const createOrderPaymentIntent = async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const userId = req.user.id;

    // Find the order
    const order = await Order.findOne({ _id: orderId, user: userId });
    if (!order) {
      return next(new AppError('Order not found', 404));
    }

    if (order.payment.status !== 'pending') {
      return next(new AppError('Payment already processed for this order', 400));
    }

    // Create or get Stripe customer
    let stripeCustomerId = req.user.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await createCustomer(
        req.user.email,
        `${req.user.firstName} ${req.user.lastName}`,
        { userId: req.user.id }
      );
      
      // Save customer ID to user
      await User.findByIdAndUpdate(userId, { stripeCustomerId: customer.id });
      stripeCustomerId = customer.id;
    }

    // Create payment intent
    const paymentIntent = await createPaymentIntent(
      order.pricing.total,
      'usd',
      {
        orderId: order._id.toString(),
        userId: userId,
        orderNumber: order.orderNumber
      }
    );

    // Update order with payment intent ID
    order.payment.transactionId = paymentIntent.id;
    order.payment.status = 'processing';
    await order.save();

    res.status(200).json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: order.pricing.total
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create payment intent from cart
export const createCartPaymentIntent = async (req, res, next) => {
  try {
    const { shippingMethod = 'standard' } = req.body;
    const userId = req.user.id;

    // Get user's cart
    const cart = await Cart.findOne({ user: userId }).populate('items.product');
    if (!cart || cart.items.length === 0) {
      return next(new AppError('Cart is empty', 400));
    }

    // Validate cart items and calculate totals
    let subtotal = 0;
    for (const item of cart.items) {
      if (!item.product.isActive) {
        return next(new AppError(`Product ${item.product.name} is no longer available`, 400));
      }
      
      if (item.product.inventory.trackQuantity && item.product.inventory.quantity < item.quantity) {
        return next(new AppError(`Insufficient stock for ${item.product.name}`, 400));
      }
      
      subtotal += item.price * item.quantity;
    }

    const tax = calculateTax(subtotal);
    const shipping = calculateShipping(1, shippingMethod);
    const total = subtotal + tax + shipping;

    // Create or get Stripe customer
    let stripeCustomerId = req.user.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await createCustomer(
        req.user.email,
        `${req.user.firstName} ${req.user.lastName}`,
        { userId: req.user.id }
      );
      
      await User.findByIdAndUpdate(userId, { stripeCustomerId: customer.id });
      stripeCustomerId = customer.id;
    }

    // Create payment intent
    const paymentIntent = await createPaymentIntent(
      total,
      'usd',
      {
        userId: userId,
        cartId: cart._id.toString(),
        itemCount: cart.totalItems.toString()
      }
    );

    res.status(200).json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: total,
        breakdown: {
          subtotal,
          tax,
          shipping,
          total
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Confirm payment and create order
export const confirmPaymentAndCreateOrder = async (req, res, next) => {
  try {
    const { 
      paymentIntentId, 
      billingAddressId, 
      shippingAddressId,
      billingAddress, 
      shippingAddress 
    } = req.body;
    const userId = req.user.id;

    // Retrieve payment intent to verify payment
    const paymentIntent = await retrievePaymentIntent(paymentIntentId);
    
    if (paymentIntent.status !== 'succeeded') {
      return next(new AppError('Payment not completed', 400));
    }

    // Get user's cart
    const cart = await Cart.findOne({ user: userId }).populate('items.product');
    if (!cart || cart.items.length === 0) {
      return next(new AppError('Cart is empty', 400));
    }
    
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
        addressSnapshot: shippingAddress,
        method: shippingAddress.method || 'standard',
        cost: 0,
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      };
    } else {
      return next(new AppError('Shipping address is required', 400));
    }

    // Create order items and update inventory
    const orderItems = [];
    for (const item of cart.items) {
      const product = item.product;
      
      // Update inventory
      if (product.inventory.trackQuantity) {
        product.inventory.quantity -= item.quantity;
        await product.save();
      }

      orderItems.push({
        product: product._id,
        productSnapshot: {
          name: product.name,
          price: item.price,
          image: product.images[0]?.url,
          sku: product.sku
        },
        quantity: item.quantity,
        price: item.price,
        total: item.price * item.quantity
      });
    }

    // Calculate totals
    const subtotal = orderItems.reduce((sum, item) => sum + item.total, 0);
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
      payment: {
        method: 'stripe',
        status: 'completed',
        transactionId: paymentIntentId,
        paidAt: new Date()
      },
      status: 'confirmed',
      timeline: [{
        status: 'confirmed',
        timestamp: new Date(),
        note: 'Order confirmed and payment received'
      }]
    });

    // Clear cart
    cart.items = [];
    cart.totalItems = 0;
    cart.totalAmount = 0;
    await cart.save();

    // Send confirmation email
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

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        order,
        paymentStatus: 'completed'
      }
    });
  } catch (error) {
    next(error);
  }
};

// Handle refund
export const processRefund = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { amount, reason = 'requested_by_customer' } = req.body;

    // Find order (admin can refund any order, users only their own)
    let query = { _id: orderId };
    if (req.user.role !== 'admin') {
      query.user = req.user.id;
    }

    const order = await Order.findOne(query);
    if (!order) {
      return next(new AppError('Order not found', 404));
    }

    if (order.payment.status !== 'completed') {
      return next(new AppError('Cannot refund unpaid order', 400));
    }

    if (order.payment.status === 'refunded') {
      return next(new AppError('Order already refunded', 400));
    }

    // Process refund with Stripe
    const refund = await createRefund(
      order.payment.transactionId,
      amount, // Partial refund if amount specified
      reason
    );

    // Update order status
    order.payment.status = 'refunded';
    order.payment.refundedAt = new Date();
    order.status = 'refunded';
    order.addTimelineEntry('refunded', `Refund processed: $${(refund.amount / 100).toFixed(2)}`, req.user.id);

    // Restore inventory for refunded items
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product && product.inventory.trackQuantity) {
        product.inventory.quantity += item.quantity;
        await product.save();
      }
    }

    await order.save();
    
    // Send refund confirmation email
    try {
      const user = await User.findById(order.user);
      if (user) {
        await sendEmail({
          to: user.email,
          template: 'refund-processed',
          data: {
            customerName: `${user.firstName} ${user.lastName}`,
            orderNumber: order.orderNumber,
            refundAmount: (refund.amount / 100).toFixed(2),
            refundMethod: 'Original payment method'
          }
        });
      }
    } catch (emailError) {
      console.error('Failed to send refund confirmation email:', emailError);
    }

    res.status(200).json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        refund: {
          id: refund.id,
          amount: refund.amount / 100,
          status: refund.status
        },
        order
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get payment methods for user
export const getPaymentMethods = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user.stripeCustomerId) {
      return res.status(200).json({
        success: true,
        data: {
          paymentMethods: []
        }
      });
    }

    const paymentMethods = await listCustomerPaymentMethods(user.stripeCustomerId);

    res.status(200).json({
      success: true,
      data: {
        paymentMethods: paymentMethods.data
      }
    });
  } catch (error) {
    next(error);
  }
};

// Remove saved payment method
export const removePaymentMethod = async (req, res, next) => {
  try {
    const { paymentMethodId } = req.params;
    
    // Verify the payment method belongs to the user
    const paymentMethod = await getPaymentMethod(paymentMethodId);
    const user = await User.findById(req.user.id);
    
    if (paymentMethod.customer !== user.stripeCustomerId) {
      return next(new AppError('Payment method not found', 404));
    }
    
    await detachPaymentMethod(paymentMethodId);
    
    res.status(200).json({
      success: true,
      message: 'Payment method removed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Update payment method (e.g., billing details)
export const updatePaymentMethodDetails = async (req, res, next) => {
  try {
    const { paymentMethodId } = req.params;
    const { billingDetails } = req.body;
    
    // Verify the payment method belongs to the user
    const paymentMethod = await getPaymentMethod(paymentMethodId);
    const user = await User.findById(req.user.id);
    
    if (paymentMethod.customer !== user.stripeCustomerId) {
      return next(new AppError('Payment method not found', 404));
    }
    
    const updatedPaymentMethod = await updatePaymentMethod(paymentMethodId, {
      billing_details: billingDetails
    });
    
    res.status(200).json({
      success: true,
      message: 'Payment method updated successfully',
      data: {
        paymentMethod: updatedPaymentMethod
      }
    });
  } catch (error) {
    next(error);
  }
};

// Process payment with saved payment method
export const payWithSavedMethod = async (req, res, next) => {
  try {
    const { paymentMethodId, orderId } = req.body;
    const userId = req.user.id;
    
    // Find the order
    const order = await Order.findOne({ _id: orderId, user: userId });
    if (!order) {
      return next(new AppError('Order not found', 404));
    }
    
    if (order.payment.status !== 'pending') {
      return next(new AppError('Payment already processed for this order', 400));
    }
    
    const user = await User.findById(userId);
    if (!user.stripeCustomerId) {
      return next(new AppError('No payment methods available', 400));
    }
    
    // Verify payment method belongs to user
    const paymentMethod = await getPaymentMethod(paymentMethodId);
    if (paymentMethod.customer !== user.stripeCustomerId) {
      return next(new AppError('Payment method not found', 404));
    }
    
    // Create payment intent with saved method
    const paymentIntent = await createPaymentIntentWithSavedMethod(
      order.pricing.total,
      'usd',
      user.stripeCustomerId,
      paymentMethodId,
      {
        orderId: order._id.toString(),
        userId: userId,
        orderNumber: order.orderNumber
      }
    );
    
    // Update order
    order.payment.transactionId = paymentIntent.id;
    order.payment.status = paymentIntent.status === 'succeeded' ? 'completed' : 'processing';
    
    if (paymentIntent.status === 'succeeded') {
      order.payment.paidAt = new Date();
      order.status = 'confirmed';
      order.addTimelineEntry('confirmed', 'Payment completed with saved method', userId);
    }
    
    await order.save();
    
    res.status(200).json({
      success: true,
      message: paymentIntent.status === 'succeeded' ? 'Payment completed successfully' : 'Payment processing',
      data: {
        paymentIntent: {
          id: paymentIntent.id,
          status: paymentIntent.status,
          clientSecret: paymentIntent.client_secret
        },
        order
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get payment analytics (admin only)
export const getPaymentAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    const matchStage = {
      'payment.status': 'completed',
      createdAt: {}
    };
    
    if (startDate) matchStage.createdAt.$gte = new Date(startDate);
    if (endDate) matchStage.createdAt.$lte = new Date(endDate);
    
    const analytics = await Order.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$pricing.total' },
          totalOrders: { $sum: 1 },
          averageOrderValue: { $avg: '$pricing.total' },
          totalTax: { $sum: '$pricing.tax' },
          totalShipping: { $sum: '$pricing.shipping' }
        }
      }
    ]);
    
    // Payment method breakdown
    const paymentMethodStats = await Order.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$payment.method',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.total' }
        }
      }
    ]);
    
    // Daily revenue trend
    const dailyRevenue = await Order.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          revenue: { $sum: '$pricing.total' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        overview: analytics[0] || {
          totalRevenue: 0,
          totalOrders: 0,
          averageOrderValue: 0,
          totalTax: 0,
          totalShipping: 0
        },
        paymentMethodStats,
        dailyRevenue
      }
    });
  } catch (error) {
    next(error);
  }
};

// Handle failed payments and retry logic
export const retryFailedPayment = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { paymentMethodId } = req.body;
    const userId = req.user.id;
    
    const order = await Order.findOne({ _id: orderId, user: userId });
    if (!order) {
      return next(new AppError('Order not found', 404));
    }
    
    if (order.payment.status !== 'failed') {
      return next(new AppError('Order payment is not in failed state', 400));
    }
    
    const user = await User.findById(userId);
    
    // Create new payment intent
    const paymentIntent = await createPaymentIntentWithSavedMethod(
      order.pricing.total,
      'usd',
      user.stripeCustomerId,
      paymentMethodId,
      {
        orderId: order._id.toString(),
        userId: userId,
        orderNumber: order.orderNumber,
        retry: 'true'
      }
    );
    
    // Update order
    order.payment.transactionId = paymentIntent.id;
    order.payment.status = 'processing';
    order.payment.failureReason = undefined;
    order.addTimelineEntry('payment_retry', 'Payment retry initiated', userId);
    
    await order.save();
    
    res.status(200).json({
      success: true,
      message: 'Payment retry initiated',
      data: {
        paymentIntent: {
          id: paymentIntent.id,
          status: paymentIntent.status,
          clientSecret: paymentIntent.client_secret
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create setup intent for saving payment methods
export const createPaymentMethodSetup = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Create or get Stripe customer
    let stripeCustomerId = req.user.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await createCustomer(
        req.user.email,
        `${req.user.firstName} ${req.user.lastName}`,
        { userId: req.user.id }
      );
      
      await User.findByIdAndUpdate(userId, { stripeCustomerId: customer.id });
      stripeCustomerId = customer.id;
    }

    const setupIntent = await createSetupIntent(stripeCustomerId, {
      userId: userId
    });

    res.status(200).json({
      success: true,
      data: {
        clientSecret: setupIntent.client_secret,
        setupIntentId: setupIntent.id
      }
    });
  } catch (error) {
    next(error);
  }
};

// Webhook handler for Stripe events
export const handleStripeWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    // Verify webhook signature
    const event = verifyWebhookSignature(req.body, signature, endpointSecret);

    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded':
        console.log('Payment succeeded:', event.data.object.id);
        // Additional logic for successful payments
        break;

      case 'payment_intent.payment_failed':
        console.log('Payment failed:', event.data.object.id);
        // Handle failed payments
        const failedPayment = event.data.object;
        
        // Find and update order
        const failedOrder = await Order.findOne({ 
          'payment.transactionId': failedPayment.id 
        });
        
        if (failedOrder) {
          failedOrder.payment.status = 'failed';
          failedOrder.payment.failureReason = failedPayment.last_payment_error?.message;
          failedOrder.addTimelineEntry('payment_failed', 'Payment failed', null);
          await failedOrder.save();
          
          // Send payment failed email
          try {
            const user = await User.findById(failedOrder.user);
            if (user) {
              await sendEmail({
                to: user.email,
                template: 'payment-failed',
                data: {
                  customerName: `${user.firstName} ${user.lastName}`,
                  orderNumber: failedOrder.orderNumber,
                  failureReason: failedPayment.last_payment_error?.message,
                  retryUrl: `${process.env.CLIENT_URL}/orders/${failedOrder._id}/retry-payment`
                }
              });
            }
          } catch (emailError) {
            console.error('Failed to send payment failed email:', emailError);
          }
        }
        break;

      case 'customer.created':
        console.log('Customer created:', event.data.object.id);
        break;
        
      case 'payment_method.attached':
        console.log('Payment method attached:', event.data.object.id);
        // Handle payment method attached to customer
        break;
        
      case 'invoice.payment_succeeded':
        console.log('Invoice payment succeeded:', event.data.object.id);
        // Handle subscription payments
        break;
        
      case 'invoice.payment_failed':
        console.log('Invoice payment failed:', event.data.object.id);
        // Handle failed subscription payments
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: 'Webhook signature verification failed' });
  }
};