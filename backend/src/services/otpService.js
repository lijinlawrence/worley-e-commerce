import crypto from 'crypto';
import twilio from 'twilio';
import { sendEmail } from './emailService.js';
import { AppError } from '../utils/AppError.js';

// Initialize Twilio client
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// OTP storage (in production, use Redis or database)
const otpStorage = new Map();

// Generate OTP
export const generateOTP = (length = 6) => {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * 10)];
  }
  return otp;
};

// Generate secure token for OTP verification
export const generateOTPToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Store OTP with expiration
export const storeOTP = (identifier, otp, type = 'email', expiryMinutes = 10) => {
  const token = generateOTPToken();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
  
  otpStorage.set(token, {
    identifier, // email or phone
    otp,
    type,
    expiresAt,
    attempts: 0,
    maxAttempts: 3
  });
  
  // Auto cleanup after expiry
  setTimeout(() => {
    otpStorage.delete(token);
  }, expiryMinutes * 60 * 1000);
  
  return token;
};

// Verify OTP
export const verifyOTP = (token, otp) => {
  const otpData = otpStorage.get(token);
  
  if (!otpData) {
    throw new AppError('Invalid or expired OTP token', 400);
  }
  
  if (new Date() > otpData.expiresAt) {
    otpStorage.delete(token);
    throw new AppError('OTP has expired', 400);
  }
  
  if (otpData.attempts >= otpData.maxAttempts) {
    otpStorage.delete(token);
    throw new AppError('Maximum OTP attempts exceeded', 400);
  }
  
  otpData.attempts++;
  
  if (otpData.otp !== otp) {
    if (otpData.attempts >= otpData.maxAttempts) {
      otpStorage.delete(token);
    }
    throw new AppError('Invalid OTP', 400);
  }
  
  // OTP verified successfully
  const result = {
    identifier: otpData.identifier,
    type: otpData.type
  };
  
  otpStorage.delete(token);
  return result;
};

// Send OTP via Email
export const sendEmailOTP = async (email, otp, purpose = 'verification') => {
  try {
    const templates = {
      verification: {
        subject: 'Verify Your Email - OTP Code',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #333; margin-bottom: 10px;">Email Verification</h1>
              <p style="color: #666; font-size: 16px;">Please verify your email address</p>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 30px; border-radius: 10px; text-align: center; margin: 30px 0;">
              <h2 style="color: #333; margin-bottom: 15px;">Your Verification Code</h2>
              <div style="font-size: 36px; font-weight: bold; color: #007bff; letter-spacing: 8px; margin: 20px 0;">
                ${otp}
              </div>
              <p style="color: #666; margin-top: 15px;">This code will expire in 10 minutes</p>
            </div>
            
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #666; font-size: 14px;">
                If you didn't request this verification, please ignore this email.
              </p>
              <p style="color: #666; font-size: 14px;">
                For security reasons, do not share this code with anyone.
              </p>
            </div>
          </div>
        `
      },
      login: {
        subject: 'Login Verification - OTP Code',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #333; margin-bottom: 10px;">Login Verification</h1>
              <p style="color: #666; font-size: 16px;">Someone is trying to log into your account</p>
            </div>
            
            <div style="background-color: #f8f9fa; padding: 30px; border-radius: 10px; text-align: center; margin: 30px 0;">
              <h2 style="color: #333; margin-bottom: 15px;">Your Login Code</h2>
              <div style="font-size: 36px; font-weight: bold; color: #28a745; letter-spacing: 8px; margin: 20px 0;">
                ${otp}
              </div>
              <p style="color: #666; margin-top: 15px;">This code will expire in 10 minutes</p>
            </div>
            
            <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; border-left: 4px solid #ffc107; margin: 20px 0;">
              <p style="color: #856404; margin: 0; font-size: 14px;">
                <strong>Security Notice:</strong> If this wasn't you, please secure your account immediately.
              </p>
            </div>
          </div>
        `
      }
    };
    
    const template = templates[purpose] || templates.verification;
    
    await sendEmail({
      to: email,
      subject: template.subject,
      html: template.html
    });
    
    console.log(`Email OTP sent to ${email}: ${otp}`);
  } catch (error) {
    console.error('Error sending email OTP:', error);
    throw new AppError('Failed to send email OTP', 500);
  }
};

// Send OTP via SMS
export const sendSMSOTP = async (phone, otp, purpose = 'verification') => {
  try {
    const messages = {
      verification: `Your verification code is: ${otp}. This code will expire in 10 minutes. Do not share this code with anyone.`,
      login: `Your login code is: ${otp}. This code will expire in 10 minutes. If this wasn't you, please secure your account.`,
      'password-reset': `Your password reset code is: ${otp}. This code will expire in 10 minutes. Do not share this code.`
    };
    
    const message = messages[purpose] || messages.verification;
    
    await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });
    
    console.log(`SMS OTP sent to ${phone}: ${otp}`);
  } catch (error) {
    console.error('Error sending SMS OTP:', error);
    throw new AppError('Failed to send SMS OTP', 500);
  }
};

// Send OTP based on type
export const sendOTP = async (identifier, type, purpose = 'verification') => {
  const otp = generateOTP();
  const token = storeOTP(identifier, otp, type);
  
  if (type === 'email') {
    await sendEmailOTP(identifier, otp, purpose);
  } else if (type === 'phone') {
    await sendSMSOTP(identifier, otp, purpose);
  } else {
    throw new AppError('Invalid OTP type', 400);
  }
  
  return { token, expiresIn: 10 * 60 * 1000 }; // 10 minutes in milliseconds
};

// Validate phone number format
export const validatePhoneNumber = (phone) => {
  const phoneRegex = /^\+[1-9]\d{1,14}$/;
  return phoneRegex.test(phone);
};

// Validate email format
export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Clean up expired OTPs (run periodically)
export const cleanupExpiredOTPs = () => {
  const now = new Date();
  for (const [token, data] of otpStorage.entries()) {
    if (now > data.expiresAt) {
      otpStorage.delete(token);
    }
  }
};

// Run cleanup every 5 minutes
setInterval(cleanupExpiredOTPs, 5 * 60 * 1000);