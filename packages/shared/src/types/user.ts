// ============================================================
// DrawFlow User & Auth Types
// ============================================================

export type AuthProvider = 'credentials' | 'google' | 'github';
export type UserRole = 'owner' | 'editor' | 'viewer' | 'commenter';
export type UserStatus = 'active' | 'inactive' | 'suspended' | 'pending';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  status: UserStatus;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  defaultWorkspaceId: string | null;
  canvasSettings: {
    defaultTool: string;
    defaultColor: string;
    defaultStrokeWidth: number;
    gridEnabled: boolean;
    snapEnabled: boolean;
  };
  notifications: {
    emailOnComment: boolean;
    emailOnMention: boolean;
    emailOnInvite: boolean;
    pushEnabled: boolean;
  };
  locale: string;
  timezone: string;
}

export interface UserSession {
  id: string;
  userId: string;
  token: string;
  refreshToken: string;
  provider: AuthProvider;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface SignUpDto {
  email: string;
  password: string;
  name: string;
}

export interface SignInDto {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JWTPayload {
  sub: string;
  email: string;
  name: string;
  role?: UserRole;
  workspaceId?: string;
  boardId?: string;
  iat: number;
  exp: number;
}
