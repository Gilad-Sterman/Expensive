import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice.js';
import dataReducer from './dataSlice.js';
import insightsReducer from './insightsSlice.js';
import uiReducer from './uiSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    data: dataReducer,
    insights: insightsReducer,
    ui: uiReducer,
  },
});
