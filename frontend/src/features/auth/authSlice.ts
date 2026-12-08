import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from './authTypes';

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isBootstrapping: boolean;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isBootstrapping: true,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{ user: AuthUser; accessToken: string }>
    ) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.isBootstrapping = false;
    },
    updateUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
    },
    clearCredentials(state) {
      state.user = null;
      state.accessToken = null;
      state.isBootstrapping = false;
    },
    finishBootstrap(state) {
      state.isBootstrapping = false;
    },
  },
});

export const { setCredentials, updateUser, clearCredentials, finishBootstrap } =
  authSlice.actions;
export const authReducer = authSlice.reducer;