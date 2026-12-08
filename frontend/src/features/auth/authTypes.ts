export type DemoRole = 'BUYER' | 'SELLER';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  avatarUrl: string | null;
  isDemo: boolean;
  demoRole: DemoRole | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  data: {
    user: AuthUser;
    accessToken: string;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface DemoLoginPayload {
  role: DemoRole;
}