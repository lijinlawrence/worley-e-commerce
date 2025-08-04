import express from 'express';
import { body } from 'express-validator';
import { validate } from '../middleware/validation.js';
import { protect } from '../middleware/auth.js';
import {
  uploadSingle,
  processAndUploadSingle,
  handleUploadError
} from '../middleware/upload.js';
import {
  initiateRegistration,
  completeRegistration,
  initiateLogin,
  completeLogin,
  passwordLogin,
  resendOTP,
  getProfile,
  updateProfile,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress,
  verifyEmail,
  logout,
  uploadAvatar,
  deleteAvatar,
  getAddresses,
  setDefaultAddress
} from '../controllers/authController.js';

const router = express.Router();

// Validation rules
const registerValidation = [
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .optional()
    .matches(/^\+[1-9]\d{1,14}$/)
    .withMessage('Please provide a valid phone number with country code'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('verificationType')
    .optional()
    .isIn(['email', 'phone'])
    .withMessage('Verification type must be email or phone')
];

const completeRegistrationValidation = [
  body('verificationToken')
    .notEmpty()
    .withMessage('Verification token is required'),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits')
];

const initiateLoginValidation = [
  body('identifier')
    .notEmpty()
    .withMessage('Email or phone number is required'),
  body('loginType')
    .optional()
    .isIn(['email', 'phone'])
    .withMessage('Login type must be email or phone')
];

const completeLoginValidation = [
  body('verificationToken')
    .notEmpty()
    .withMessage('Verification token is required'),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits'),
  body('userId')
    .isMongoId()
    .withMessage('Valid user ID is required')
];

const passwordLoginValidation = [
  body('identifier')
    .notEmpty()
    .withMessage('Email or phone number is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const resendOTPValidation = [
  body('identifier')
    .notEmpty()
    .withMessage('Email or phone number is required'),
  body('type')
    .isIn(['email', 'phone'])
    .withMessage('Type must be email or phone'),
  body('purpose')
    .optional()
    .isIn(['verification', 'login', 'password-reset'])
    .withMessage('Invalid purpose')
];

const changePasswordValidation = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number')
];

const addressValidation = [
  body('type')
    .isIn(['billing', 'shipping'])
    .withMessage('Address type must be either billing or shipping'),
  body('label')
    .trim()
    .notEmpty()
    .withMessage('Address label is required')
    .isLength({ min: 1, max: 50 })
    .withMessage('Label must be between 1 and 50 characters'),
  body('street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  body('city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('state')
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  body('postalCode')
    .trim()
    .notEmpty()
    .withMessage('Postal code is required'),
  body('country')
    .optional()
    .trim()
    .isLength({ min: 2, max: 2 })
    .withMessage('Country code must be 2 characters')
];

// Public routes
router.post('/register/initiate', registerValidation, validate, initiateRegistration);
router.post('/register/complete', completeRegistrationValidation, validate, completeRegistration);
router.post('/login/initiate', initiateLoginValidation, validate, initiateLogin);
router.post('/login/complete', completeLoginValidation, validate, completeLogin);
router.post('/login/password', passwordLoginValidation, validate, passwordLogin);
router.post('/resend-otp', resendOTPValidation, validate, resendOTP);
router.get('/verify-email/:token', verifyEmail);

// Protected routes
router.use(protect); // All routes below are protected

router.post('/logout', logout);
router.get('/profile', getProfile);
router.put('/profile',
  uploadSingle('avatar'),
  processAndUploadSingle('avatars', { width: 200, height: 200 }),
  handleUploadError,
  updateProfile
);
router.put('/change-password', changePasswordValidation, validate, changePassword);

// Avatar management
router.post('/avatar',
  uploadSingle('avatar'),
  processAndUploadSingle('avatars', { width: 200, height: 200 }),
  handleUploadError,
  uploadAvatar
);
router.delete('/avatar', deleteAvatar);

// Address management
router.post('/addresses', addressValidation, validate, addAddress);
router.get('/addresses', getAddresses);
router.put('/addresses/:addressId', addressValidation, validate, updateAddress);
router.patch('/addresses/:addressId/default', setDefaultAddress);
router.delete('/addresses/:addressId', deleteAddress);

export default router;