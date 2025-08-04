import stripe from '../config/stripe.js';
import { AppError } from '../utils/AppError.js';

// Create payment intent
export const createPaymentIntent = async (amount, currency = 'usd', metadata = {}) => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency,
      metadata,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    return paymentIntent;
  } catch (error) {
    console.error('Error creating payment intent:', error);
    throw new AppError('Failed to create payment intent', 500);
  }
};

// Confirm payment intent
export const confirmPaymentIntent = async (paymentIntentId, paymentMethodId) => {
  try {
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId, {
      payment_method: paymentMethodId,
    });

    return paymentIntent;
  } catch (error) {
    console.error('Error confirming payment:', error);
    throw new AppError('Payment confirmation failed', 400);
  }
};

// Retrieve payment intent
export const retrievePaymentIntent = async (paymentIntentId) => {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    return paymentIntent;
  } catch (error) {
    console.error('Error retrieving payment intent:', error);
    throw new AppError('Failed to retrieve payment information', 500);
  }
};

// Create customer
export const createCustomer = async (email, name, metadata = {}) => {
  try {
    const customer = await stripe.customers.create({
      email,
      name,
      metadata,
    });

    return customer;
  } catch (error) {
    console.error('Error creating customer:', error);
    throw new AppError('Failed to create customer', 500);
  }
};

// Create refund
export const createRefund = async (paymentIntentId, amount = null, reason = 'requested_by_customer') => {
  try {
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amount ? Math.round(amount * 100) : undefined, // Partial refund if amount specified
      reason,
    });

    return refund;
  } catch (error) {
    console.error('Error creating refund:', error);
    throw new AppError('Failed to process refund', 500);
  }
};

// Webhook signature verification
export const verifyWebhookSignature = (payload, signature, endpointSecret) => {
  try {
    const event = stripe.webhooks.constructEvent(payload, signature, endpointSecret);
    return event;
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    throw new AppError('Invalid webhook signature', 400);
  }
};

// Calculate application fee (for marketplace scenarios)
export const calculateApplicationFee = (amount, feePercentage = 2.9) => {
  return Math.round(amount * (feePercentage / 100) * 100); // Convert to cents
};

// Create setup intent for saving payment methods
export const createSetupIntent = async (customerId, metadata = {}) => {
  try {
    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      metadata,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    return setupIntent;
  } catch (error) {
    console.error('Error creating setup intent:', error);
    throw new AppError('Failed to create setup intent', 500);
  }
};

// List customer payment methods
export const listCustomerPaymentMethods = async (customerId, type = 'card') => {
  try {
    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type,
    });

    return paymentMethods;
  } catch (error) {
    console.error('Error listing payment methods:', error);
    throw new AppError('Failed to retrieve payment methods', 500);
  }
};

// Detach payment method from customer
export const detachPaymentMethod = async (paymentMethodId) => {
  try {
    const paymentMethod = await stripe.paymentMethods.detach(paymentMethodId);
    return paymentMethod;
  } catch (error) {
    console.error('Error detaching payment method:', error);
    throw new AppError('Failed to remove payment method', 500);
  }
};

// Update payment method
export const updatePaymentMethod = async (paymentMethodId, updates) => {
  try {
    const paymentMethod = await stripe.paymentMethods.update(paymentMethodId, updates);
    return paymentMethod;
  } catch (error) {
    console.error('Error updating payment method:', error);
    throw new AppError('Failed to update payment method', 500);
  }
};

// Create payment intent with saved payment method
export const createPaymentIntentWithSavedMethod = async (amount, currency = 'usd', customerId, paymentMethodId, metadata = {}) => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency,
      customer: customerId,
      payment_method: paymentMethodId,
      confirmation_method: 'manual',
      confirm: true,
      metadata,
      return_url: `${process.env.CLIENT_URL}/payment/return`,
    });

    return paymentIntent;
  } catch (error) {
    console.error('Error creating payment intent with saved method:', error);
    throw new AppError('Failed to process payment with saved method', 500);
  }
};

// Get payment method details
export const getPaymentMethod = async (paymentMethodId) => {
  try {
    const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId);
    return paymentMethod;
  } catch (error) {
    console.error('Error retrieving payment method:', error);
    throw new AppError('Failed to retrieve payment method', 500);
  }
};

// Create subscription (for future subscription features)
export const createSubscription = async (customerId, priceId, metadata = {}) => {
  try {
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      metadata,
      payment_behavior: 'default_incomplete',
      payment_settings: { save_default_payment_method: 'on_subscription' },
      expand: ['latest_invoice.payment_intent'],
    });

    return subscription;
  } catch (error) {
    console.error('Error creating subscription:', error);
    throw new AppError('Failed to create subscription', 500);
  }
};

// Process dispute (chargeback handling)
export const handleDispute = async (disputeId, evidence = {}) => {
  try {
    const dispute = await stripe.disputes.update(disputeId, {
      evidence,
    });

    return dispute;
  } catch (error) {
    console.error('Error handling dispute:', error);
    throw new AppError('Failed to handle dispute', 500);
  }
};