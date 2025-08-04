import User from '../models/User.js';
import { generateToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { generateRandomString } from '../utils/helpers.js';
import { sendEmail } from '../services/emailService.js';
import { 
  sendOTP, 
  verifyOTP, 
  validatePhoneNumber, 
  validateEmail 
} from '../services/otpService.js';
import { deleteImage } from '../config/cloudinary.js';

// Register user
export const initiateRegistration = async (req, res, next) => {
  try {
    const { firstName, lastName, email, phone, password, verificationType } = req.body;
    
    // Validate input
    if (!firstName || !lastName || !password) {
      return next(new AppError('First name, last name, and password are required', 400));
    }
    
    if (!email && !phone) {
      return next(new AppError('Either email or phone number is required', 400));
    }
    
    if (email && !validateEmail(email)) {
      return next(new AppError('Please provide a valid email address', 400));
    }
    
    if (phone && !validatePhoneNumber(phone)) {
      return next(new AppError('Please provide a valid phone number with country code', 400));
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        ...(email ? [{ email }] : []),
        ...(phone ? [{ phone }] : [])
      ]
    });
    
    if (existingUser) {
      return next(new AppError('User with this email or phone already exists', 409));
    }
    
    // Determine verification type
    const verifyBy = verificationType || (email ? 'email' : 'phone');
    const identifier = verifyBy === 'email' ? email : phone;
    
    // Send OTP
    const { token, expiresIn } = await sendOTP(identifier, verifyBy, 'verification');
    
    // Store registration data temporarily (in production, use Redis)
    const registrationData = {
      firstName,
      lastName,
      email,
      phone,
      password,
      verificationType: verifyBy,
      identifier
    };
    
    // In production, store this in Redis with expiration
    req.session = req.session || {};
    req.session[`registration_${token}`] = registrationData;
    
    res.status(200).json({
      success: true,
      message: `Verification code sent to your ${verifyBy}`,
      data: {
        verificationToken: token,
        verificationType: verifyBy,
        identifier: verifyBy === 'email' ? email : `***${phone.slice(-4)}`,
        expiresIn
      }
    });
  } catch (error) {
    next(error);
  }
};

// Complete registration with OTP verification
export const completeRegistration = async (req, res, next) => {
  try {
    const { verificationToken, otp } = req.body;
    
    if (!verificationToken || !otp) {
      return next(new AppError('Verification token and OTP are required', 400));
    }
    
    // Verify OTP
    const { identifier, type } = verifyOTP(verificationToken, otp);
    
    // Get registration data
    const registrationData = req.session?.[`registration_${verificationToken}`];
    if (!registrationData) {
      return next(new AppError('Registration session expired. Please start again.', 400));
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        ...(registrationData.email ? [{ email: registrationData.email }] : []),
        ...(registrationData.phone ? [{ phone: registrationData.phone }] : [])
      ]
    });
    
    if (existingUser) {
      return next(new AppError('User with this email or phone already exists', 409));
    }
    
    // Create user
    const user = await User.create({
      firstName: registrationData.firstName,
      lastName: registrationData.lastName,
      email: registrationData.email,
      phone: registrationData.phone,
      password: registrationData.password,
      emailVerified: type === 'email',
      phoneVerified: type === 'phone'
    });
    
    // Clean up session data
    delete req.session[`registration_${verificationToken}`];
    
    // Generate token
    const token = generateToken(user._id);
    
    // Send welcome email
    try {
      if (user.email) {
        await sendEmail({
          to: user.email,
          template: 'welcome',
          data: {
            firstName: user.firstName
          }
        });
      }
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError);
    }
    
    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

// Initiate login with OTP
export const initiateLogin = async (req, res, next) => {
  try {
    const { identifier, loginType } = req.body; // identifier can be email or phone
    
    // Validate input
    if (!identifier) {
      return next(new AppError('Please provide email or phone number', 400));
    }
    
    // Determine if identifier is email or phone
    const isEmail = validateEmail(identifier);
    const isPhone = validatePhoneNumber(identifier);
    
    if (!isEmail && !isPhone) {
      return next(new AppError('Please provide a valid email or phone number', 400));
    }
    
    const searchField = isEmail ? 'email' : 'phone';
    const verificationType = loginType || (isEmail ? 'email' : 'phone');
    
    // Find user
    const user = await User.findOne({ [searchField]: identifier });
    
    if (!user) {
      return next(new AppError('No account found with this email or phone number', 404));
    }
    
    // Check if user is active
    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated', 401));
    }
    
    // Check if account is locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
      return next(new AppError('Account temporarily locked due to too many failed attempts', 423));
    }
    
    // Send OTP
    const otpIdentifier = verificationType === 'email' ? user.email : user.phone;
    
    if (!otpIdentifier) {
      return next(new AppError(`${verificationType} not available for this account`, 400));
    }
    
    const { token, expiresIn } = await sendOTP(otpIdentifier, verificationType, 'login');
    
    res.status(200).json({
      success: true,
      message: `Login code sent to your ${verificationType}`,
      data: {
        verificationToken: token,
        verificationType,
        identifier: verificationType === 'email' ? user.email : `***${user.phone?.slice(-4)}`,
        expiresIn,
        userId: user._id
      }
    });
  } catch (error) {
    next(error);
  }
};

// Complete login with OTP verification
export const completeLogin = async (req, res, next) => {
  try {
    const { verificationToken, otp, userId } = req.body;
    
    if (!verificationToken || !otp || !userId) {
      return next(new AppError('Verification token, OTP, and user ID are required', 400));
    }
    
    // Verify OTP
    const { identifier, type } = verifyOTP(verificationToken, otp);
    
    // Find user and verify
    const user = await User.findById(userId);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    // Verify the identifier matches
    const userIdentifier = type === 'email' ? user.email : user.phone;
    if (userIdentifier !== identifier) {
      return next(new AppError('Invalid verification', 400));
    }
    
    // Reset login attempts and update last login
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save();
    
    // Generate token
    const token = generateToken(user._id);
    
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    // Increment login attempts on failed OTP
    if (req.body.userId && error.message.includes('Invalid OTP')) {
      try {
        const user = await User.findById(req.body.userId);
        if (user) {
          user.loginAttempts = (user.loginAttempts || 0) + 1;
          
          // Lock account after 5 failed attempts for 30 minutes
          if (user.loginAttempts >= 5) {
            user.lockUntil = new Date(Date.now() + 30 * 60 * 1000);
          }
          
          await user.save();
        }
      } catch (updateError) {
        console.error('Error updating login attempts:', updateError);
      }
    }
    next(error);
  }
};

// Traditional password-based login (optional)
export const passwordLogin = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    
    if (!identifier || !password) {
      return next(new AppError('Please provide email/phone and password', 400));
    }
    
    // Determine if identifier is email or phone
    const isEmail = validateEmail(identifier);
    const searchField = isEmail ? 'email' : 'phone';
    
    // Find user and include password
    const user = await User.findOne({ [searchField]: identifier }).select('+password');
    
    if (!user || !(await user.matchPassword(password))) {
      // Increment login attempts
      if (user) {
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        if (user.loginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 30 * 60 * 1000);
        }
        await user.save();
      }
      return next(new AppError('Invalid credentials', 401));
    }
    
    // Check if user is active
    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated', 401));
    }
    
    // Check if account is locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
      return next(new AppError('Account temporarily locked due to too many failed attempts', 423));
    }
    
    // Reset login attempts and update last login
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save();
    
    // Generate token
    const token = generateToken(user._id);
    
    // Remove password from response
    user.password = undefined;
    
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

// Resend OTP
export const resendOTP = async (req, res, next) => {
  try {
    const { identifier, type, purpose = 'verification' } = req.body;
    
    if (!identifier || !type) {
      return next(new AppError('Identifier and type are required', 400));
    }
    
    if (type === 'email' && !validateEmail(identifier)) {
      return next(new AppError('Please provide a valid email address', 400));
    }
    
    if (type === 'phone' && !validatePhoneNumber(identifier)) {
      return next(new AppError('Please provide a valid phone number', 400));
    }
    
    // Send new OTP
    const { token, expiresIn } = await sendOTP(identifier, type, purpose);
    
    res.status(200).json({
      success: true,
      message: `New verification code sent to your ${type}`,
      data: {
        verificationToken: token,
        expiresIn
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get current user profile
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    res.status(200).json({
      success: true,
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update user profile
export const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = ['firstName', 'lastName', 'phone', 'avatar'];
    const updates = {};
    
    // Handle uploaded avatar
    if (req.uploadedImage) {
      // Get current user to delete old avatar
      const currentUser = await User.findById(req.user.id);
      if (currentUser && currentUser.avatar && currentUser.avatar.publicId) {
        try {
          await deleteImage(currentUser.avatar.publicId);
        } catch (error) {
          console.error('Error deleting old avatar:', error);
        }
      }
      
      updates.avatar = {
        url: req.uploadedImage.url,
        publicId: req.uploadedImage.publicId
      };
    }

    // Filter allowed fields
    Object.keys(req.body).forEach(key => {
      if (allowedFields.includes(key)) {
        updates[key] = req.body[key];
      }
    });
    
    const user = await User.findByIdAndUpdate(
      req.user.id,
      updates,
      {
        new: true,
        runValidators: true
      }
    );
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Change password
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return next(new AppError('Please provide both current and new password', 400));
    }
    
    // Get user with password
    const user = await User.findById(req.user.id).select('+password');
    
    // Check current password
    if (!(await user.matchPassword(currentPassword))) {
      return next(new AppError('Current password is incorrect', 400));
    }
    
    // Update password
    user.password = newPassword;
    await user.save();
    
    // Generate new token
    const token = generateToken(user._id);
    
    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
      data: {
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

// Add address
export const addAddress = async (req, res, next) => {
  try {
    const { type, label, street, city, state, postalCode, country, isDefault } = req.body;
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    // If this is set as default, unset other default addresses of same type
    if (isDefault) {
      user.addresses.forEach(addr => {
        if (addr.type === type) {
          addr.isDefault = false;
        }
      });
    }
    
    // Add new address
    user.addresses.push({
      type,
      label,
      street,
      city,
      state,
      postalCode,
      country: country || 'US',
      isDefault: isDefault || false
    });
    
    await user.save();
    
    res.status(201).json({
      success: true,
      message: 'Address added successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get user addresses
export const getAddresses = async (req, res, next) => {
  try {
    const { type } = req.query; // Filter by type if provided
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    let addresses = user.addresses.filter(addr => addr.isActive);
    
    if (type) {
      addresses = addresses.filter(addr => addr.type === type);
    }
    
    res.status(200).json({
      success: true,
      data: {
        addresses
      }
    });
  } catch (error) {
    next(error);
  }
};

// Set default address
export const setDefaultAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    const address = user.addresses.id(addressId);
    
    if (!address) {
      return next(new AppError('Address not found', 404));
    }
    
    // Unset other default addresses of same type
    user.addresses.forEach(addr => {
      if (addr.type === address.type) {
        addr.isDefault = false;
      }
    });
    
    // Set this address as default
    address.isDefault = true;
    
    await user.save();
    
    res.status(200).json({
      success: true,
      message: 'Default address updated successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update address
export const updateAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    const updates = req.body;
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    const address = user.addresses.id(addressId);
    
    if (!address) {
      return next(new AppError('Address not found', 404));
    }
    
    // If setting as default, unset other default addresses of same type
    if (updates.isDefault) {
      user.addresses.forEach(addr => {
        if (addr.type === address.type && addr._id.toString() !== addressId) {
          addr.isDefault = false;
        }
      });
    }
    
    // Update address
    Object.keys(updates).forEach(key => {
      if (address[key] !== undefined) {
        address[key] = updates[key];
      }
    });
    
    await user.save();
    
    res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete address
export const deleteAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    
    const addressIndex = user.addresses.findIndex(
      addr => addr._id.toString() === addressId
    );
    
    if (addressIndex === -1) {
      return next(new AppError('Address not found', 404));
    }
    
    user.addresses.splice(addressIndex, 1);
    await user.save();
    
    res.status(200).json({
      success: true,
      message: 'Address deleted successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};

// Verify email
export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.params;
    
    const user = await User.findOne({ emailVerificationToken: token });
    
    if (!user) {
      return next(new AppError('Invalid verification token', 400));
    }
    
    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    await user.save();
    
    res.status(200).json({
      success: true,
      message: 'Email verified successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Logout (client-side token removal)
export const logout = (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logout successful'
  });
};

// Upload user avatar
export const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.uploadedImage) {
      return next(new AppError('No image uploaded', 400));
    }

    // Get current user to delete old avatar
    const currentUser = await User.findById(req.user.id);
    if (currentUser && currentUser.avatar && currentUser.avatar.publicId) {
      try {
        await deleteImage(currentUser.avatar.publicId);
      } catch (error) {
        console.error('Error deleting old avatar:', error);
      }
    }

    // Update user avatar
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        avatar: {
          url: req.uploadedImage.url,
          publicId: req.uploadedImage.publicId
        }
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Avatar uploaded successfully',
      data: {
        user,
        avatar: req.uploadedImage
      }
    });
  } catch (error) {
    next(error);
  }
};

// Delete user avatar
export const deleteAvatar = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user.avatar || !user.avatar.publicId) {
      return next(new AppError('No avatar to delete', 400));
    }

    // Delete from cloud storage
    try {
      await deleteImage(user.avatar.publicId);
    } catch (error) {
      console.error('Error deleting avatar from cloud storage:', error);
    }

    // Remove avatar from user
    user.avatar = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Avatar deleted successfully',
      data: {
        user
      }
    });
  } catch (error) {
    next(error);
  }
};