# D2C E-commerce API

A comprehensive Direct-to-Consumer e-commerce API built with Node.js, Express.js, and MongoDB.

## Features

- **User Management**: Registration, authentication, profile management
- **OTP Authentication**: Email and SMS-based OTP verification for registration and login
- **Product Catalog**: CRUD operations, categories, search, filtering
- **Shopping Cart**: Persistent cart with real-time updates
- **Order Management**: Complete order lifecycle with status tracking
- **Admin Dashboard**: User and product management, analytics
- **Email Notifications**: Order confirmations, shipping updates
- **Security**: JWT authentication, input validation, rate limiting

## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Payments**: Stripe Payment Processing
- **Image Upload**: Multer + Cloudinary
- **Validation**: Express-validator
- **Email**: Nodemailer
- **Security**: Helmet, CORS, Rate limiting

## Project Structure

```
src/
├── config/
│   └── database.js          # Database connection
├── controllers/
│   ├── authController.js    # Authentication logic
│   ├── productController.js # Product management
│   ├── cartController.js    # Shopping cart
│   ├── orderController.js   # Order processing
│   └── userController.js    # User management
├── middleware/
│   ├── auth.js             # Authentication middleware
│   ├── errorHandler.js     # Global error handling
│   ├── notFound.js         # 404 handler
│   └── validation.js       # Input validation
├── models/
│   ├── User.js             # User schema
│   ├── Product.js          # Product schema
│   ├── Cart.js             # Cart schema
│   └── Order.js            # Order schema
├── routes/
│   ├── auth.js             # Authentication routes
│   ├── products.js         # Product routes
│   ├── cart.js             # Cart routes
│   ├── orders.js           # Order routes
│   └── users.js            # User management routes
├── services/
│   └── emailService.js     # Email service
└── utils/
    ├── AppError.js         # Custom error class
    ├── constants.js        # Application constants
    └── helpers.js          # Utility functions
```

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file with the following variables:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/ecommerce
   JWT_SECRET=your-super-secret-jwt-key
   JWT_EXPIRE=7d
   CLIENT_URL=http://localhost:3000
   
   # Email Configuration
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   EMAIL_FROM_NAME=E-commerce Store
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register/initiate` - Start registration process with OTP
- `POST /register/complete` - Complete registration with OTP verification
- `POST /login/initiate` - Start login process with OTP
- `POST /login/complete` - Complete login with OTP verification
- `POST /login/password` - Traditional password-based login
- `POST /resend-otp` - Resend OTP code
- `GET /profile` - Get user profile (protected)
- `PUT /profile` - Update profile (protected)
- `PUT /change-password` - Change password (protected)
- `POST /addresses` - Add address (protected)
- `GET /addresses` - Get addresses (protected)
- `PUT /addresses/:id` - Update address (protected)
- `PATCH /addresses/:id/default` - Set default address (protected)
- `DELETE /addresses/:id` - Delete address (protected)

### Products (`/api/products`)
- `GET /` - Get all products (with filtering, sorting, pagination)
- `GET /featured` - Get featured products
- `GET /categories` - Get product categories
- `GET /brands` - Get product brands
- `GET /search` - Search products
- `GET /category/:category` - Get products by category
- `GET /:id` - Get single product
- `POST /` - Create product (admin only)
- `PUT /:id` - Update product (admin only)
- `DELETE /:id` - Delete product (admin only)
- `PATCH /:id/toggle-status` - Toggle product status (admin only)
- `GET /admin/stats` - Get product statistics (admin only)

### Product Reviews
- `POST /:id/reviews` - Add review (protected)
- `PUT /:id/reviews/:reviewId` - Update review (protected)
- `DELETE /:id/reviews/:reviewId` - Delete review (protected)

### Shopping Cart (`/api/cart`)
- `GET /` - Get user cart (protected)
- `POST /add` - Add item to cart (protected)
- `PUT /update/:productId` - Update cart item (protected)
- `DELETE /remove/:productId` - Remove item from cart (protected)
- `DELETE /clear` - Clear cart (protected)

### Orders (`/api/orders`)
- `POST /` - Create order (protected)
- `GET /my-orders` - Get user orders (protected)
- `GET /:id` - Get single order (protected)
- `PUT /:id/cancel` - Cancel order (protected)
- `GET /` - Get all orders (admin only)
- `PUT /:id/status` - Update order status (admin only)

### Payments (`/api/payments`)
- `POST /create-intent/cart` - Create payment intent from cart (protected)
- `POST /create-intent/order` - Create payment intent for order (protected)
- `POST /confirm-payment` - Confirm payment and create order (protected)
- `POST /refund/:orderId` - Process refund (protected)
- `GET /methods` - Get saved payment methods (protected)
- `POST /setup-intent` - Setup intent for saving payment methods (protected)
- `POST /webhook` - Stripe webhook handler (public)

### Image Upload (`/api/upload`)
- `POST /image` - Upload single image (protected)
- `POST /images` - Upload multiple images (protected)
- `POST /product-images` - Upload product images (admin only)
- `POST /avatar` - Upload user avatar (protected)
- `DELETE /image/:publicId` - Delete image (admin only)

### User Management (`/api/users`)
- `GET /` - Get all users (admin only)
- `GET /stats` - Get user statistics (admin only)
- `GET /:id` - Get single user (admin only)
- `PUT /:id` - Update user (admin only)
- `DELETE /:id` - Delete/deactivate user (admin only)

## Address Management System

The application uses a sophisticated address management system that eliminates redundancy and follows e-commerce best practices:

### **1. User Address Book**
Users can save multiple addresses with labels for easy identification:

```bash
# Add new address
POST /api/auth/addresses
{
  "type": "billing", // or "shipping"
  "label": "Home Address",
  "street": "123 Main St",
  "city": "New York",
  "state": "NY",
  "postalCode": "10001",
  "country": "US",
  "isDefault": true
}

# Get user addresses
GET /api/auth/addresses?type=billing

# Set default address
PATCH /api/auth/addresses/:addressId/default
```

### **2. Order Address Handling**
Orders can use saved addresses or accept new ones:

```bash
# Using saved addresses
POST /api/orders
{
  "items": [...],
  "billingAddressId": "address_id_here",
  "shippingAddressId": "address_id_here",
  "payment": {...}
}

# Using new addresses (guest checkout)
POST /api/orders
{
  "items": [...],
  "billingAddress": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "phone": "+1234567890",
    "street": "123 Main St",
    "city": "New York",
    "state": "NY",
    "postalCode": "10001",
    "country": "US"
  },
  "shippingAddress": {
    "firstName": "John",
    "lastName": "Doe",
    "street": "456 Oak Ave",
    "city": "Boston",
    "state": "MA",
    "postalCode": "02101",
    "country": "US",
    "method": "express"
  },
  "payment": {...}
}
```

### **3. Address Snapshots**
Orders store address snapshots to maintain historical accuracy:
- **Address References**: Link to user's saved addresses
- **Address Snapshots**: Frozen copy of address data at order time
- **Data Integrity**: Orders remain accurate even if user updates addresses

### **4. Benefits of This Approach**
- **No Redundancy**: Single source of truth for user addresses
- **Flexibility**: Support both registered users and guest checkout
- **Historical Accuracy**: Order addresses never change
- **User Experience**: Quick checkout with saved addresses
- **Data Consistency**: Proper normalization and relationships

## How to Add Products

### OTP Authentication Setup

#### 1. Email OTP Configuration
The application uses your existing email service configuration for sending email OTPs.

#### 2. SMS OTP Configuration (Twilio)
1. Sign up at [Twilio Console](https://console.twilio.com/)
2. Get your Account SID and Auth Token
3. Purchase a phone number for sending SMS
4. Add credentials to `.env`:
   ```env
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your-auth-token
   TWILIO_PHONE_NUMBER=+1234567890
   ```

### Authentication Flow Examples

#### Registration with Email OTP:
```bash
# 1. Initiate registration
POST /api/auth/register/initiate
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "SecurePass123!",
  "verificationType": "email"
}

# 2. Complete registration with OTP
POST /api/auth/register/complete
{
  "verificationToken": "token-from-step-1",
  "otp": "123456"
}
```

#### Registration with Phone OTP:
```bash
# 1. Initiate registration
POST /api/auth/register/initiate
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "password": "SecurePass123!",
  "verificationType": "phone"
}

# 2. Complete registration with OTP
POST /api/auth/register/complete
{
  "verificationToken": "token-from-step-1",
  "otp": "123456"
}
```

#### Login with OTP:
```bash
# 1. Initiate login
POST /api/auth/login/initiate
{
  "identifier": "john@example.com", // or phone number
  "loginType": "email" // or "phone"
}

# 2. Complete login with OTP
POST /api/auth/login/complete
{
  "verificationToken": "token-from-step-1",
  "otp": "123456",
  "userId": "user-id-from-step-1"
}
```

#### Traditional Password Login:
```bash
POST /api/auth/login/password
{
  "identifier": "john@example.com", // or phone number
  "password": "SecurePass123!"
}
```

### Method 1: Using API Endpoints (Recommended)

   # Initiate registration
   POST /api/auth/register/initiate
   ```bash
   POST /api/auth/login
   {
     "email": "admin@example.com",
     "password": "Admin123!",
     "verificationType": "email"
   }
   
   # Complete with OTP received via email
   POST /api/auth/register/complete
   {
     "verificationToken": "your-verification-token",
     "otp": "123456"
   }
   ```

2. **Login to get JWT token**:
   ```bash
   POST /api/products
   # Option 1: OTP Login
   POST /api/auth/login/initiate
   {
     "name": "iPhone 15 Pro",
     "description": "Latest iPhone with advanced features",
     "price": 999.99,
     "originalPrice": 1099.99,
     "category": "electronics",
     "subCategory": "smartphones",
     "brand": "Apple",
     "images": [
       {
         "url": "https://example.com/iphone15.jpg",
         "alt": "iPhone 15 Pro",
         "isPrimary": true
       }
     ],
     "inventory": {
       "quantity": 50,
       "lowStockThreshold": 10,
       "trackQuantity": true
     },
     "specifications": {
       "Storage": "256GB",
       "Color": "Space Black",
       "Display": "6.1-inch Super Retina XDR"
     },
     "tags": ["smartphone", "apple", "5g"],
     "isFeatured": true,
     "discount": {
       "type": "percentage",
       "value": 10,
       "startDate": "2024-01-01",
     "identifier": "admin@example.com",
     "loginType": "email"
   }
   
   POST /api/auth/login/complete
   {
     "verificationToken": "your-verification-token",
     "otp": "123456",
     "userId": "your-user-id"
   }
   
   # Option 2: Password Login
   POST /api/auth/login/password
   {
     "identifier": "admin@example.com",
     "password": "Admin123!"
   }
   ```

### Method 2: Direct Database Insert

You can also add products directly to MongoDB:

```javascript
// Connect to MongoDB and insert sample products
const sampleProducts = [
  {
    name: "MacBook Pro 16-inch",
    description: "Powerful laptop for professionals",
    price: 2499.99,
    category: "electronics",
    subCategory: "laptops",
    brand: "Apple",
    sku: "MAC-ELE-0001",
    images: [
      {
        url: "https://images.pexels.com/photos/205421/pexels-photo-205421.jpeg",
        alt: "MacBook Pro",
        isPrimary: true
      }
    ],
    inventory: {
      quantity: 25,
      lowStockThreshold: 5,
      trackQuantity: true
    },
    specifications: {
      "Processor": "M3 Pro",
      "RAM": "32GB",
      "Storage": "1TB SSD",
      "Display": "16-inch Liquid Retina XDR"
    },
    tags: ["laptop", "apple", "professional"],
    isFeatured: true,
    isActive: true
  }
];
```

## Sample Data

The application includes sample data for testing. You can create an admin user and add products using the API endpoints.

### Create Admin User
```bash
POST /api/auth/register
{
  "firstName": "Admin",
  "lastName": "User",
  "email": "admin@example.com",
  "password": "Admin123!"
}
```

Then update the user role to 'admin' in the database or through the user management API.

## Environment Variables

Make sure to set up all required environment variables in your `.env` file:

- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `STRIPE_SECRET_KEY`: Stripe secret key for payment processing
- `STRIPE_WEBHOOK_SECRET`: Stripe webhook endpoint secret
- `CLOUDINARY_*`: Cloudinary configuration for image uploads
- `EMAIL_*`: Email service configuration for notifications
- `CLIENT_URL`: Frontend application URL for CORS

## Payment Processing Setup

### 1. Stripe Configuration
1. Create a [Stripe account](https://dashboard.stripe.com/register)
2. Get your API keys from the Stripe Dashboard
3. Add them to your `.env` file:
   ```env
   STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_SECRET_KEY=sk_test_...
   ```

### 2. Webhook Setup
1. In Stripe Dashboard, go to Webhooks
2. Add endpoint: `https://yourdomain.com/api/payments/webhook`
3. Select events: `payment_intent.succeeded`, `payment_intent.payment_failed`
4. Copy the webhook secret to your `.env` file

### 3. Payment Flow
```javascript
// 1. Create payment intent from cart
const response = await fetch('/api/payments/create-intent/cart', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ shippingMethod: 'standard' })
});

// 2. Use Stripe.js on frontend to collect payment
const { clientSecret } = response.data;

// 3. Confirm payment and create order
await fetch('/api/payments/confirm-payment', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    paymentIntentId: 'pi_...',
    billing: { /* billing info */ },
    shipping: { /* shipping info */ }
  })
});
```

## Advanced Payment Features

### 1. Saved Payment Methods
```javascript
// Setup intent for saving payment methods
const setupResponse = await fetch('/api/payments/setup-intent', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` }
});

// Get saved payment methods
const methodsResponse = await fetch('/api/payments/methods', {
  headers: { 'Authorization': `Bearer ${token}` }
});

// Pay with saved method
await fetch('/api/payments/pay-with-saved-method', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    paymentMethodId: 'pm_...',
    orderId: 'order_id'
  })
});
```

### 2. Payment Analytics (Admin)
```javascript
// Get payment analytics
const analytics = await fetch('/api/payments/admin/analytics?startDate=2024-01-01&endDate=2024-12-31', {
  headers: { 'Authorization': `Bearer ${adminToken}` }
});
```

### 3. Failed Payment Retry
```javascript
// Retry failed payment
await fetch('/api/payments/retry-payment/ORDER_ID', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    paymentMethodId: 'pm_...'
  })
});
```

### 4. Partial Refunds
```javascript
// Process partial refund
await fetch('/api/payments/refund/ORDER_ID', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    amount: 50.00,
    reason: 'requested_by_customer'
  })
});
```

### 5. Email Notifications
The system automatically sends:
- **Order confirmations** when orders are placed
- **Payment failed notifications** with retry links
- **Payment reminders** for pending payments
- **Refund confirmations** when refunds are processed
- **Shipping notifications** when orders are shipped

## Security Features

- **OTP-based Authentication**: Secure email and SMS verification
- **Account Lockout**: Protection against brute force attacks
- **Multi-factor Authentication**: Email and phone verification options
- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- Rate limiting
- CORS protection
- Helmet security headers
- MongoDB injection protection

## Error Handling

The API includes comprehensive error handling with:
- Custom error classes
- Validation error formatting
- Development vs production error responses
- Async error catching

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.