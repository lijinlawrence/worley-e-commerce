import { createSlice } from '@reduxjs/toolkit';
import {
  getProducts,
  getProduct,
  getFeaturedProducts,
  getProductsByCategory,
  searchProducts,
  getCategories,
  getBrands,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleProductStatus,
  getProductStats,
  addReview,
  updateReview,
  deleteReview,
} from '../actions/productActions';

const initialState = {
  // Products
  products: [],
  featuredProducts: [],
  currentProduct: null,
  productsByCategory: {},
  
  // Categories and filters
  categories: [],
  brands: [],
  
  // Search
  searchResults: [],
  searchQuery: '',
  
  // Pagination
  pagination: {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  },
  
  // Filters
  filters: {
    category: '',
    brand: '',
    minPrice: '',
    maxPrice: '',
    rating: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  },
  
  // Loading states
  loading: false,
  featuredLoading: false,
  productLoading: false,
  categoriesLoading: false,
  brandsLoading: false,
  searchLoading: false,
  adminLoading: false,
  
  // Error states
  error: null,
  featuredError: null,
  productError: null,
  categoriesError: null,
  brandsError: null,
  searchError: null,
  adminError: null,
  
  // Admin
  productStats: null,
  statsLoading: false,
  statsError: null,
};

const productSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {
    // Clear errors
    clearError: (state) => {
      state.error = null;
      state.featuredError = null;
      state.productError = null;
      state.categoriesError = null;
      state.brandsError = null;
      state.searchError = null;
      state.adminError = null;
      state.statsError = null;
    },
    
    // Clear current product
    clearCurrentProduct: (state) => {
      state.currentProduct = null;
      state.productError = null;
    },
    
    // Clear search results
    clearSearchResults: (state) => {
      state.searchResults = [];
      state.searchQuery = '';
      state.searchError = null;
    },
    
    // Set filters
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
      state.pagination.page = 1; // Reset to first page when filters change
    },
    
    // Clear filters
    clearFilters: (state) => {
      state.filters = {
        category: '',
        brand: '',
        minPrice: '',
        maxPrice: '',
        rating: '',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };
      state.pagination.page = 1;
    },
    
    // Set pagination
    setPagination: (state, action) => {
      state.pagination = { ...state.pagination, ...action.payload };
    },
    
    // Set search query
    setSearchQuery: (state, action) => {
      state.searchQuery = action.payload;
    },
  },
  extraReducers: (builder) => {
    // Get all products
    builder
      .addCase(getProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload.products;
        state.pagination = {
          page: action.payload.pagination?.page || 1,
          limit: action.payload.pagination?.limit || 12,
          total: action.payload.pagination?.total || 0,
          totalPages: action.payload.pagination?.totalPages || 0,
        };
      })
      .addCase(getProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
    
    // Get single product
    builder
      .addCase(getProduct.pending, (state) => {
        state.productLoading = true;
        state.productError = null;
      })
      .addCase(getProduct.fulfilled, (state, action) => {
        state.productLoading = false;
        state.currentProduct = action.payload.product;
      })
      .addCase(getProduct.rejected, (state, action) => {
        state.productLoading = false;
        state.productError = action.payload;
      });
    
    // Get featured products
    builder
      .addCase(getFeaturedProducts.pending, (state) => {
        state.featuredLoading = true;
        state.featuredError = null;
      })
      .addCase(getFeaturedProducts.fulfilled, (state, action) => {
        state.featuredLoading = false;
        state.featuredProducts = action.payload.products;
      })
      .addCase(getFeaturedProducts.rejected, (state, action) => {
        state.featuredLoading = false;
        state.featuredError = action.payload;
      });
    
    // Get products by category
    builder
      .addCase(getProductsByCategory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getProductsByCategory.fulfilled, (state, action) => {
        state.loading = false;
        state.productsByCategory[action.payload.category] = action.payload.products;
        state.pagination = {
          page: action.payload.pagination?.page || 1,
          limit: action.payload.pagination?.limit || 12,
          total: action.payload.pagination?.total || 0,
          totalPages: action.payload.pagination?.totalPages || 0,
        };
      })
      .addCase(getProductsByCategory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
    
    // Search products
    builder
      .addCase(searchProducts.pending, (state) => {
        state.searchLoading = true;
        state.searchError = null;
      })
      .addCase(searchProducts.fulfilled, (state, action) => {
        state.searchLoading = false;
        state.searchResults = action.payload.products;
        state.searchQuery = action.payload.query;
        state.pagination = {
          page: action.payload.pagination?.page || 1,
          limit: action.payload.pagination?.limit || 12,
          total: action.payload.pagination?.total || 0,
          totalPages: action.payload.pagination?.totalPages || 0,
        };
      })
      .addCase(searchProducts.rejected, (state, action) => {
        state.searchLoading = false;
        state.searchError = action.payload;
      });
    
    // Get categories
    builder
      .addCase(getCategories.pending, (state) => {
        state.categoriesLoading = true;
        state.categoriesError = null;
      })
      .addCase(getCategories.fulfilled, (state, action) => {
        state.categoriesLoading = false;
        state.categories = action.payload.categories;
      })
      .addCase(getCategories.rejected, (state, action) => {
        state.categoriesLoading = false;
        state.categoriesError = action.payload;
      });
    
    // Get brands
    builder
      .addCase(getBrands.pending, (state) => {
        state.brandsLoading = true;
        state.brandsError = null;
      })
      .addCase(getBrands.fulfilled, (state, action) => {
        state.brandsLoading = false;
        state.brands = action.payload.brands;
      })
      .addCase(getBrands.rejected, (state, action) => {
        state.brandsLoading = false;
        state.brandsError = action.payload;
      });
    
    // Admin: Create product
    builder
      .addCase(createProduct.pending, (state) => {
        state.adminLoading = true;
        state.adminError = null;
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        state.adminLoading = false;
        state.products.unshift(action.payload.product);
      })
      .addCase(createProduct.rejected, (state, action) => {
        state.adminLoading = false;
        state.adminError = action.payload;
      });
    
    // Admin: Update product
    builder
      .addCase(updateProduct.pending, (state) => {
        state.adminLoading = true;
        state.adminError = null;
      })
      .addCase(updateProduct.fulfilled, (state, action) => {
        state.adminLoading = false;
        const index = state.products.findIndex(p => p._id === action.payload.product._id);
        if (index !== -1) {
          state.products[index] = action.payload.product;
        }
        if (state.currentProduct && state.currentProduct._id === action.payload.product._id) {
          state.currentProduct = action.payload.product;
        }
      })
      .addCase(updateProduct.rejected, (state, action) => {
        state.adminLoading = false;
        state.adminError = action.payload;
      });
    
    // Admin: Delete product
    builder
      .addCase(deleteProduct.pending, (state) => {
        state.adminLoading = true;
        state.adminError = null;
      })
      .addCase(deleteProduct.fulfilled, (state, action) => {
        state.adminLoading = false;
        state.products = state.products.filter(p => p._id !== action.payload.productId);
        if (state.currentProduct && state.currentProduct._id === action.payload.productId) {
          state.currentProduct = null;
        }
      })
      .addCase(deleteProduct.rejected, (state, action) => {
        state.adminLoading = false;
        state.adminError = action.payload;
      });
    
    // Admin: Toggle product status
    builder
      .addCase(toggleProductStatus.pending, (state) => {
        state.adminLoading = true;
        state.adminError = null;
      })
      .addCase(toggleProductStatus.fulfilled, (state, action) => {
        state.adminLoading = false;
        const index = state.products.findIndex(p => p._id === action.payload.product._id);
        if (index !== -1) {
          state.products[index] = action.payload.product;
        }
        if (state.currentProduct && state.currentProduct._id === action.payload.product._id) {
          state.currentProduct = action.payload.product;
        }
      })
      .addCase(toggleProductStatus.rejected, (state, action) => {
        state.adminLoading = false;
        state.adminError = action.payload;
      });
    
    // Admin: Get product statistics
    builder
      .addCase(getProductStats.pending, (state) => {
        state.statsLoading = true;
        state.statsError = null;
      })
      .addCase(getProductStats.fulfilled, (state, action) => {
        state.statsLoading = false;
        state.productStats = action.payload.stats;
      })
      .addCase(getProductStats.rejected, (state, action) => {
        state.statsLoading = false;
        state.statsError = action.payload;
      });
    
    // Reviews
    builder
      .addCase(addReview.pending, (state) => {
        state.productLoading = true;
        state.productError = null;
      })
      .addCase(addReview.fulfilled, (state, action) => {
        state.productLoading = false;
        if (state.currentProduct && state.currentProduct._id === action.payload.productId) {
          state.currentProduct = action.payload.product;
        }
      })
      .addCase(addReview.rejected, (state, action) => {
        state.productLoading = false;
        state.productError = action.payload;
      })
      
      .addCase(updateReview.pending, (state) => {
        state.productLoading = true;
        state.productError = null;
      })
      .addCase(updateReview.fulfilled, (state, action) => {
        state.productLoading = false;
        if (state.currentProduct && state.currentProduct._id === action.payload.productId) {
          state.currentProduct = action.payload.product;
        }
      })
      .addCase(updateReview.rejected, (state, action) => {
        state.productLoading = false;
        state.productError = action.payload;
      })
      
      .addCase(deleteReview.pending, (state) => {
        state.productLoading = true;
        state.productError = null;
      })
      .addCase(deleteReview.fulfilled, (state, action) => {
        state.productLoading = false;
        if (state.currentProduct && state.currentProduct._id === action.payload.productId) {
          state.currentProduct = action.payload.product;
        }
      })
      .addCase(deleteReview.rejected, (state, action) => {
        state.productLoading = false;
        state.productError = action.payload;
      });
  },
});

export const {
  clearError,
  clearCurrentProduct,
  clearSearchResults,
  setFilters,
  clearFilters,
  setPagination,
  setSearchQuery,
} = productSlice.actions;

export default productSlice.reducer; 