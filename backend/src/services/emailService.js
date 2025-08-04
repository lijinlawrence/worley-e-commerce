import nodemailer from 'nodemailer';

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

// Email templates
const templates = {
  welcome: (data) => ({
    subject: 'Welcome to Our Store!',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Welcome ${data.firstName}!</h1>
        <p>Thank you for joining our store. We're excited to have you as a customer!</p>
        <p>Your account has been successfully created. You can now start shopping and enjoy our amazing products.</p>
        <div style="margin: 30px 0;">
          <a href="${process.env.CLIENT_URL}" 
             style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Start Shopping
          </a>
        </div>
        <p>If you have any questions, feel free to contact our support team.</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'order-confirmation': (data) => ({
    subject: `Order Confirmation - ${data.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Order Confirmation</h1>
        <p>Hi ${data.customerName},</p>
        <p>Thank you for your order! We've received your order and it's being processed.</p>
        
        <div style="background-color: #f8f9fa; padding: 20px; margin: 20px 0; border-radius: 5px;">
          <h3>Order Details</h3>
          <p><strong>Order Number:</strong> ${data.orderNumber}</p>
          <p><strong>Order Date:</strong> ${data.orderDate}</p>
          <p><strong>Total Amount:</strong> $${data.total}</p>
        </div>
        
        <div style="margin: 30px 0;">
          <a href="${process.env.CLIENT_URL}/orders/${data.orderNumber}" 
             style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            View Order
          </a>
        </div>
        
        <p>You'll receive another email when your order ships.</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'order-shipped': (data) => ({
    subject: `Your order has shipped - ${data.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Your Order Has Shipped!</h1>
        <p>Hi ${data.customerName},</p>
        <p>Great news! Your order has been shipped and is on its way to you.</p>
        
        <div style="background-color: #f8f9fa; padding: 20px; margin: 20px 0; border-radius: 5px;">
          <h3>Shipping Details</h3>
          <p><strong>Order Number:</strong> ${data.orderNumber}</p>
          <p><strong>Tracking Number:</strong> ${data.trackingNumber}</p>
          <p><strong>Carrier:</strong> ${data.carrier}</p>
          <p><strong>Estimated Delivery:</strong> ${data.estimatedDelivery}</p>
        </div>
        
        <div style="margin: 30px 0;">
          <a href="${data.trackingUrl}" 
             style="background-color: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Track Your Package
          </a>
        </div>
        
        <p>Thank you for shopping with us!</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'password-reset': (data) => ({
    subject: 'Password Reset Request',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Password Reset Request</h1>
        <p>Hi ${data.firstName},</p>
        <p>You requested to reset your password. Click the button below to reset it:</p>
        
        <div style="margin: 30px 0;">
          <a href="${process.env.CLIENT_URL}/reset-password?token=${data.resetToken}" 
             style="background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Reset Password
          </a>
        </div>
        
        <p>This link will expire in 1 hour for security reasons.</p>
        <p>If you didn't request this password reset, please ignore this email.</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'payment-failed': (data) => ({
    subject: `Payment Failed - ${data.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #dc3545;">Payment Failed</h1>
        <p>Hi ${data.customerName},</p>
        <p>Unfortunately, we were unable to process your payment for order ${data.orderNumber}.</p>
        
        <div style="background-color: #f8d7da; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #dc3545;">
          <h3 style="color: #721c24; margin-top: 0;">Payment Error</h3>
          <p style="color: #721c24; margin-bottom: 0;">${data.failureReason || 'Payment processing failed'}</p>
        </div>
        
        <p>Don't worry! You can easily retry your payment using the button below:</p>
        
        <div style="margin: 30px 0;">
          <a href="${data.retryUrl}" 
             style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Retry Payment
          </a>
        </div>
        
        <p>If you continue to experience issues, please contact our support team.</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'payment-reminder': (data) => ({
    subject: `Payment Reminder - ${data.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #ffc107;">Payment Reminder</h1>
        <p>Hi ${data.customerName},</p>
        <p>This is a friendly reminder that your payment for order ${data.orderNumber} is still pending.</p>
        
        <div style="background-color: #fff3cd; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #ffc107;">
          <h3 style="color: #856404; margin-top: 0;">Order Details</h3>
          <p style="color: #856404;"><strong>Order Number:</strong> ${data.orderNumber}</p>
          <p style="color: #856404;"><strong>Amount:</strong> $${data.amount}</p>
          <p style="color: #856404; margin-bottom: 0;"><strong>Order Date:</strong> ${data.orderDate}</p>
        </div>
        
        <p>Please complete your payment to avoid order cancellation:</p>
        
        <div style="margin: 30px 0;">
          <a href="${data.paymentUrl}" 
             style="background-color: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Complete Payment
          </a>
        </div>
        
        <p>If you have any questions, please don't hesitate to contact us.</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  }),
  
  'refund-processed': (data) => ({
    subject: `Refund Processed - ${data.orderNumber}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #28a745;">Refund Processed</h1>
        <p>Hi ${data.customerName},</p>
        <p>Your refund for order ${data.orderNumber} has been processed successfully.</p>
        
        <div style="background-color: #d4edda; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #28a745;">
          <h3 style="color: #155724; margin-top: 0;">Refund Details</h3>
          <p style="color: #155724;"><strong>Refund Amount:</strong> $${data.refundAmount}</p>
          <p style="color: #155724;"><strong>Refund Method:</strong> ${data.refundMethod}</p>
          <p style="color: #155724; margin-bottom: 0;"><strong>Processing Time:</strong> 3-5 business days</p>
        </div>
        
        <p>The refund will appear on your original payment method within 3-5 business days.</p>
        <p>Thank you for shopping with us!</p>
        <p>Best regards,<br>The Store Team</p>
      </div>
    `
  })
};

// Send email function
export const sendEmail = async ({ to, subject, template, data, html, text }) => {
  try {
    const transporter = createTransporter();
    
    let emailContent = {};
    
    if (template && templates[template]) {
      emailContent = templates[template](data);
    } else {
      emailContent = { subject, html, text };
    }
    
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'E-commerce Store'}" <${process.env.EMAIL_USER}>`,
      to,
      subject: emailContent.subject || subject,
      html: emailContent.html || html,
      text: emailContent.text || text
    };
    
    const info = await transporter.sendMail(mailOptions);
    
    console.log('Email sent successfully:', info.messageId);
    return info;
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};

// Send bulk emails
export const sendBulkEmails = async (emails) => {
  try {
    const transporter = createTransporter();
    const promises = emails.map(email => transporter.sendMail(email));
    
    const results = await Promise.allSettled(promises);
    
    const successful = results.filter(result => result.status === 'fulfilled').length;
    const failed = results.filter(result => result.status === 'rejected').length;
    
    console.log(`Bulk email results: ${successful} successful, ${failed} failed`);
    
    return { successful, failed, results };
  } catch (error) {
    console.error('Error sending bulk emails:', error);
    throw error;
  }
};