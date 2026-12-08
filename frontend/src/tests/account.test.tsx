import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  computeListingStatusCounts,
  filterMyListingsByStatus,
  getListingLockTooltip,
  isListingMutationLocked,
  isProfileFormDirty,
  passwordChangeFormSchema,
  type ProfileFormValues,
} from '../features/account/accountUtils';
import { SecuritySettingsTab } from '../features/account/SecuritySettingsTab';
import { authReducer } from '../features/auth/authSlice';
import { baseApi } from '../shared/api/baseApi';
import {
  applyThemeToDocument,
  getStoredThemePreference,
  resolveTheme,
  saveThemePreference,
  THEME_STORAGE_KEY,
} from '../shared/theme/themeUtils';
import { toastReducer } from '../shared/toast/toastSlice';

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      toast: toastReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('Profile settings dirty-state & password validation', () => {
  const initial: ProfileFormValues = {
    firstName: 'Alex',
    lastName: 'Morgan',
    username: 'alexmorgan',
    bio: 'Curated tech seller',
    avatarUrl: 'https://res.cloudinary.com/demo/avatar.jpg',
  };

  it('detects clean vs dirty profile values accurately', () => {
    expect(isProfileFormDirty(initial, { ...initial })).toBe(false);
    expect(
      isProfileFormDirty(initial, {
        ...initial,
        firstName: '  Alex  ',
        username: 'ALEXMORGAN',
      })
    ).toBe(false);

    expect(
      isProfileFormDirty(initial, { ...initial, bio: 'Updated bio' })
    ).toBe(true);
    expect(
      isProfileFormDirty(initial, { ...initial, avatarUrl: null })
    ).toBe(true);
  });

  it('validates password confirmation and enforces different new password', () => {
    const mismatch = passwordChangeFormSchema.safeParse({
      currentPassword: 'OldPassword1!',
      newPassword: 'NewPassword2!',
      confirmPassword: 'DifferentPassword2!',
    });
    expect(mismatch.success).toBe(false);

    const unchanged = passwordChangeFormSchema.safeParse({
      currentPassword: 'SamePassword1!',
      newPassword: 'SamePassword1!',
      confirmPassword: 'SamePassword1!',
    });
    expect(unchanged.success).toBe(false);

    const valid = passwordChangeFormSchema.safeParse({
      currentPassword: 'OldPassword1!',
      newPassword: 'NewStrongPassword2!',
      confirmPassword: 'NewStrongPassword2!',
    });
    expect(valid.success).toBe(true);
  });
});

describe('SecuritySettingsTab Demo Account Guard UI', () => {
  it('shows Demo Guard banner and disables password inputs for demo accounts', () => {
    render(
      <Provider store={createTestStore()}>
        <MemoryRouter>
          <SecuritySettingsTab isDemo />
        </MemoryRouter>
      </Provider>
    );

    expect(
      screen.getByText('Demo account password cannot be changed')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toBeDisabled();
    expect(screen.getByLabelText('New password')).toBeDisabled();
    expect(screen.getByLabelText('Confirm new password')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Update password' })
    ).toBeDisabled();
  });

  it('enables password inputs for standard non-demo accounts', () => {
    render(
      <Provider store={createTestStore()}>
        <MemoryRouter>
          <SecuritySettingsTab isDemo={false} />
        </MemoryRouter>
      </Provider>
    );

    expect(
      screen.queryByText('Demo account password cannot be changed')
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).not.toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Update password' })
    ).not.toBeDisabled();
  });
});

describe('My Listings status filtering & lock checks', () => {
  const sampleListings = [
    { id: '1', status: 'AVAILABLE' as const },
    { id: '2', status: 'AVAILABLE' as const },
    { id: '3', status: 'RESERVED' as const },
    { id: '4', status: 'SOLD' as const },
  ];

  it('computes accurate status counts and filters items', () => {
    expect(computeListingStatusCounts(sampleListings)).toEqual({
      ALL: 4,
      AVAILABLE: 2,
      RESERVED: 1,
      SOLD: 1,
    });

    expect(filterMyListingsByStatus(sampleListings, 'ALL')).toHaveLength(4);
    expect(filterMyListingsByStatus(sampleListings, 'AVAILABLE')).toHaveLength(
      2
    );
    expect(filterMyListingsByStatus(sampleListings, 'RESERVED')).toHaveLength(
      1
    );
    expect(filterMyListingsByStatus(sampleListings, 'SOLD')).toHaveLength(1);
  });

  it('locks edit/delete mutations for RESERVED and SOLD listings', () => {
    expect(isListingMutationLocked('AVAILABLE')).toBe(false);
    expect(isListingMutationLocked('RESERVED')).toBe(true);
    expect(isListingMutationLocked('SOLD')).toBe(true);
    expect(getListingLockTooltip('AVAILABLE')).toBeUndefined();
    expect(getListingLockTooltip('RESERVED')).toContain('Reserved');
    expect(getListingLockTooltip('SOLD')).toContain('Sold');
  });
});

describe('Theme persistence & resolution', () => {
  it('defaults to dark, persists light/system preference, and applies data-theme', () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    expect(getStoredThemePreference()).toBe('dark');

    saveThemePreference('light');
    expect(getStoredThemePreference()).toBe('light');

    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');

    applyThemeToDocument('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);

    applyThemeToDocument('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});