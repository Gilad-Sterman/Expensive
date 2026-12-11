import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const authApi = axios.create({ baseURL: '/api/auth' });
const withToken = (cfg = {}) => {
  const token = localStorage.getItem('exp_token');
  return { ...cfg, headers: { ...(cfg.headers || {}), Authorization: `Bearer ${token}` } };
};

export const login = createAsyncThunk('auth/login', async ({ email, password }, { rejectWithValue }) => {
  try {
    const { data } = await authApi.post('/login', { email, password });
    localStorage.setItem('exp_token', data.token);
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Login failed');
  }
});

export const signup = createAsyncThunk('auth/signup', async (payload, { rejectWithValue }) => {
  try {
    const { data } = await authApi.post('/signup', payload);
    localStorage.setItem('exp_token', data.token);
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Signup failed');
  }
});

export const fetchMe = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    const { data } = await authApi.get('/me', withToken());
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Session expired');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    profile: null,
    token: localStorage.getItem('exp_token'),
    status: 'idle',
    error: null,
  },
  reducers: {
    logoutLocal(state) {
      state.user = null;
      state.profile = null;
      state.token = null;
      localStorage.removeItem('exp_token');
    },
  },
  extraReducers: (builder) => {
    const pending = (state) => { state.status = 'loading'; state.error = null; };
    const authed = (state, action) => {
      state.status = 'ready';
      state.user = action.payload.user;
      state.token = action.payload.token ?? state.token;
    };
    const failed = (state, action) => { state.status = 'error'; state.error = action.payload; };

    builder
      .addCase(login.pending, pending).addCase(login.fulfilled, authed).addCase(login.rejected, failed)
      .addCase(signup.pending, pending).addCase(signup.fulfilled, authed).addCase(signup.rejected, failed)
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.status = 'ready';
        state.user = action.payload.user;
        state.profile = action.payload.profile;
      })
      .addCase(fetchMe.rejected, (state) => {
        state.user = null;
        state.token = null;
        localStorage.removeItem('exp_token');
      });
  },
});

export const { logoutLocal } = authSlice.actions;
export default authSlice.reducer;
