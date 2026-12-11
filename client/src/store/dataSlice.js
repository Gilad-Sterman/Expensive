import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/client.js';

export const fetchAccounts = createAsyncThunk('data/accounts', async () => {
  const { data } = await api.get('/accounts');
  return data.data;
});

export const fetchCategories = createAsyncThunk('data/categories', async () => {
  const { data } = await api.get('/categories');
  return data.data;
});

export const fetchTransactions = createAsyncThunk('data/transactions', async (params = {}) => {
  const { data } = await api.get('/transactions', { params });
  return data;
});

export const fetchRecurring = createAsyncThunk('data/recurring', async () => {
  const { data } = await api.get('/recurring');
  return data.data;
});

export const fetchSummary = createAsyncThunk('data/summary', async (month) => {
  const { data } = await api.get('/dashboard/summary', { params: { month } });
  return data.data;
});

export const updateTxnCategory = createAsyncThunk('data/txnCategory', async ({ id, category_id }) => {
  await api.patch(`/transactions/${id}/category`, { category_id });
  return { id, category_id };
});

export const addTransaction = createAsyncThunk('data/addTxn', async (payload) => {
  const { data } = await api.post('/transactions', payload);
  return data.data;
});

const dataSlice = createSlice({
  name: 'data',
  initialState: {
    accounts: [],
    categories: [],
    transactions: { data: [], total: 0 },
    recurring: [],
    summary: null,
    status: 'idle',
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAccounts.fulfilled, (s, a) => { s.accounts = a.payload; })
      .addCase(fetchCategories.fulfilled, (s, a) => { s.categories = a.payload; })
      .addCase(fetchTransactions.fulfilled, (s, a) => { s.transactions = a.payload; })
      .addCase(fetchRecurring.fulfilled, (s, a) => { s.recurring = a.payload; })
      .addCase(fetchSummary.fulfilled, (s, a) => { s.summary = a.payload; })
      .addCase(updateTxnCategory.fulfilled, (s, a) => {
        const t = s.transactions.data.find((x) => x.id === a.payload.id);
        if (t) t.category_id = a.payload.category_id;
      });
  },
});

export default dataSlice.reducer;
