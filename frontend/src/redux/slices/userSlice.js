import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  users: [],
  currentUser: null,
  loading: false,
  error: null,
  userLoading: false,
  userError: null,
  stats: null,
  statsLoading: false,
  statsError: null,
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    // Set users
    setUsers: (state, action) => {
      state.users = action.payload;
    },
    
    // Add new user
    addUser: (state, action) => {
      state.users.unshift(action.payload);
    },
    
    // Update user
    updateUser: (state, action) => {
      const index = state.users.findIndex(user => user._id === action.payload._id);
      if (index !== -1) {
        state.users[index] = action.payload;
      }
      if (state.currentUser && state.currentUser._id === action.payload._id) {
        state.currentUser = action.payload;
      }
    },
    
    // Remove user
    removeUser: (state, action) => {
      state.users = state.users.filter(user => user._id !== action.payload);
      if (state.currentUser && state.currentUser._id === action.payload) {
        state.currentUser = null;
      }
    },
    
    // Set current user
    setCurrentUser: (state, action) => {
      state.currentUser = action.payload;
    },
    
    // Clear current user
    clearCurrentUser: (state) => {
      state.currentUser = null;
    },
    
    // Set user stats
    setUserStats: (state, action) => {
      state.stats = action.payload;
    },
    
    // Clear error
    clearError: (state) => {
      state.error = null;
      state.userError = null;
      state.statsError = null;
    },
  },
});

export const {
  setUsers,
  addUser,
  updateUser,
  removeUser,
  setCurrentUser,
  clearCurrentUser,
  setUserStats,
  clearError,
} = userSlice.actions;

export default userSlice.reducer; 