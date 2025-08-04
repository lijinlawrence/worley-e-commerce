import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  orders: [],
  currentOrder: null,
  loading: false,
  error: null,
  orderLoading: false,
  orderError: null,
};

const orderSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    // Set orders
    setOrders: (state, action) => {
      state.orders = action.payload;
    },
    
    // Add new order
    addOrder: (state, action) => {
      state.orders.unshift(action.payload);
    },
    
    // Update order
    updateOrder: (state, action) => {
      const index = state.orders.findIndex(order => order._id === action.payload._id);
      if (index !== -1) {
        state.orders[index] = action.payload;
      }
      if (state.currentOrder && state.currentOrder._id === action.payload._id) {
        state.currentOrder = action.payload;
      }
    },
    
    // Set current order
    setCurrentOrder: (state, action) => {
      state.currentOrder = action.payload;
    },
    
    // Clear current order
    clearCurrentOrder: (state) => {
      state.currentOrder = null;
    },
    
    // Clear error
    clearError: (state) => {
      state.error = null;
      state.orderError = null;
    },
  },
});

export const {
  setOrders,
  addOrder,
  updateOrder,
  setCurrentOrder,
  clearCurrentOrder,
  clearError,
} = orderSlice.actions;

export default orderSlice.reducer; 