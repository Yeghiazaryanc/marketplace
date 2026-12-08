import type { AuthUser } from '../auth/authTypes';
import type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
} from '../listings/listingTypes';

export interface PublicProfileUser {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface PublicProfileStats {
  listingsCount: number;
  soldCount: number;
  averageRating: number;
  ratingsCount: number;
}

export interface PublicProfileListing {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  images: string[];
  createdAt: string;
}

export interface PublicProfileReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
}

export interface PublicProfileData {
  user: PublicProfileUser;
  stats: PublicProfileStats;
  activeListings: PublicProfileListing[];
  reviews: PublicProfileReview[];
}

export interface PublicProfileResponse {
  data: PublicProfileData;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export interface UpdateProfileResponse {
  data: {
    user: AuthUser;
  };
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  data: {
    user: AuthUser;
    accessToken: string;
    message: string;
  };
}