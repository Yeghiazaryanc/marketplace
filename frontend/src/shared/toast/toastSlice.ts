import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  items: ToastItem[];
}

const initialState: ToastState = {
  items: [],
};

const toastSlice = createSlice({
  name: 'toast',
  initialState,
  reducers: {
    pushToast(state, action: PayloadAction<Omit<ToastItem, 'id'> & { id?: string }>) {
      const id =
        action.payload.id ??
        `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      state.items.push({
        id,
        title: action.payload.title,
        description: action.payload.description,
        variant: action.payload.variant,
      });
      if (state.items.length > 4) {
        state.items.shift();
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const { pushToast, dismissToast } = toastSlice.actions;
export const toastReducer = toastSlice.reducer;