import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: { quickAddOpen: false, toast: null },
  reducers: {
    openQuickAdd(state) { state.quickAddOpen = true; },
    closeQuickAdd(state) { state.quickAddOpen = false; },
    setToast(state, action) { state.toast = action.payload; },
    clearToast(state) { state.toast = null; },
  },
});

export const { openQuickAdd, closeQuickAdd, setToast, clearToast } = uiSlice.actions;
export default uiSlice.reducer;
