import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/client.js';

export const fetchInsights = createAsyncThunk('insights/fetch', async (status) => {
  const { data } = await api.get('/insights', { params: status ? { status } : {} });
  return data.data;
});

export const setInsightStatus = createAsyncThunk('insights/status', async ({ id, status }) => {
  const { data } = await api.patch(`/insights/${id}/status`, { status });
  return data.data;
});

export const runInsights = createAsyncThunk('insights/run', async () => {
  const { data } = await api.post('/insights/run');
  return data.data;
});

const insightsSlice = createSlice({
  name: 'insights',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchInsights.fulfilled, (s, a) => { s.items = a.payload; })
      .addCase(setInsightStatus.fulfilled, (s, a) => {
        const item = s.items.find((i) => i.id === a.payload.id);
        if (item) item.status = a.payload.status;
      });
  },
});

export default insightsSlice.reducer;
