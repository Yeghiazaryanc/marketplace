import { createBrowserRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { AccountFavoritesPage } from '../pages/AccountFavoritesPage';
import { AccountListingsPage } from '../pages/AccountListingsPage';
import { AccountMessagesPage } from '../pages/AccountMessagesPage';
import { AccountNotificationsPage } from '../pages/AccountNotificationsPage';
import { AccountProfilePage } from '../pages/AccountProfilePage';
import { AccountPurchasesPage } from '../pages/AccountPurchasesPage';
import { AccountSettingsPage } from '../pages/AccountSettingsPage';
import { CheckoutCancelPage } from '../pages/CheckoutCancelPage';
import { CheckoutSuccessPage } from '../pages/CheckoutSuccessPage';
import { DiscoverPage } from '../pages/DiscoverPage';
import { EditListingPage } from '../pages/EditListingPage';
import { HomePage } from '../pages/HomePage';
import { ListingDetailPage } from '../pages/ListingDetailPage';
import { LoginPage } from '../pages/LoginPage';
import { PublicProfilePage } from '../pages/PublicProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { SellPage } from '../pages/SellPage';
import { AccountLayout } from '../shared/layouts/AccountLayout';
import { MainLayout } from '../shared/layouts/MainLayout';
import { CategoriesPage } from '../pages/CategoriesPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    element: <MainLayout />,
    children: [
      {
        path: '/',
        element: <HomePage />,
      },
      {
        path: '/discover',
        element: <DiscoverPage />,
      },
      { 
        path: '/categories', 
        element: <CategoriesPage /> 
      },
      {
        path: '/listings/:id',
        element: <ListingDetailPage />,
      },
      {
        path: '/users/:username',
        element: <PublicProfilePage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: '/sell',
            element: <SellPage />,
          },
          {
            path: '/listings/:id/edit',
            element: <EditListingPage />,
          },
          {
            path: '/checkout/success',
            element: <CheckoutSuccessPage />,
          },
          {
            path: '/checkout/cancel',
            element: <CheckoutCancelPage />,
          },
          {
            path: '/account',
            element: <AccountLayout />,
            children: [
              {
                index: true,
                element: <Navigate to="/account/profile" replace />,
              },
              {
                path: 'profile',
                element: <AccountProfilePage />,
              },
              {
                path: 'listings',
                element: <AccountListingsPage />,
              },
              {
                path: 'purchases',
                element: <AccountPurchasesPage />,
              },
              {
                path: 'favorites',
                element: <AccountFavoritesPage />,
              },
              {
                path: 'messages',
                element: <AccountMessagesPage />,
              },
              {
                path: 'notifications',
                element: <AccountNotificationsPage />,
              },
              {
                path: 'settings',
                element: <AccountSettingsPage />,
              },
            ],
          },
        ],
      },
      { 
        path: '*', 
        element: <NotFoundPage /> 
      },
    ],
  },
]);