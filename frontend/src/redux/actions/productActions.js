import { createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../lib/axios';

// Get all products with filters
export const getProducts = createAsyncThunk(
  'products/getProducts',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await api.get('/products', { params });
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Get single product
export const getProduct = createAsyncThunk(
  'products/getProduct',
  async (productId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/products/${productId}`);
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Get featured products
export const getFeaturedProducts = createAsyncThunk(
  'products/getFeaturedProducts',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/products/featured');
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Get products by category
export const getProductsByCategory = createAsyncThunk(
  'products/getProductsByCategory',
  async ({ category, params = {} }, { rejectWithValue }) => {
    try {
      const response = await api.get(`/products/category/${category}`, { params });
      return { category, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Search products
export const searchProducts = createAsyncThunk(
  'products/searchProducts',
  async ({ query, params = {} }, { rejectWithValue }) => {
    try {
      const response = await api.get('/products/search', { 
        params: { q: query, ...params } 
      });
      return { query, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Get categories
export const getCategories = createAsyncThunk(
  'products/getCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/products/categories');
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Get brands
export const getBrands = createAsyncThunk(
  'products/getBrands',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/products/brands');
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Admin: Create product
export const createProduct = createAsyncThunk(
  'products/createProduct',
  async (productData, { rejectWithValue }) => {
    try {
      const response = await api.post('/products', productData);
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Admin: Update product
export const updateProduct = createAsyncThunk(
  'products/updateProduct',
  async ({ productId, productData }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/products/${productId}`, productData);
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Admin: Delete product
export const deleteProduct = createAsyncThunk(
  'products/deleteProduct',
  async (productId, { rejectWithValue }) => {
    try {
      const response = await api.delete(`/products/${productId}`);
      return { productId, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Admin: Toggle product status
export const toggleProductStatus = createAsyncThunk(
  'products/toggleProductStatus',
  async (productId, { rejectWithValue }) => {
    try {
      const response = await api.patch(`/products/${productId}/toggle-status`);
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Admin: Get product statistics
export const getProductStats = createAsyncThunk(
  'products/getProductStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/products/admin/stats');
      return response.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Add review to product
export const addReview = createAsyncThunk(
  'products/addReview',
  async ({ productId, reviewData }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/products/${productId}/reviews`, reviewData);
      return { productId, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Update review
export const updateReview = createAsyncThunk(
  'products/updateReview',
  async ({ productId, reviewId, reviewData }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/products/${productId}/reviews/${reviewId}`, reviewData);
      return { productId, reviewId, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Delete review
export const deleteReview = createAsyncThunk(
  'products/deleteReview',
  async ({ productId, reviewId }, { rejectWithValue }) => {
    try {
      const response = await api.delete(`/products/${productId}/reviews/${reviewId}`);
      return { productId, reviewId, ...response.data };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
); 