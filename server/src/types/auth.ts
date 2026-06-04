export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface UserCredentials {
  username: string;
  password: string;
}

export interface RegisterData extends UserCredentials {
  email: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: Omit<User, 'passwordHash'>;
  message?: string;
}

export interface GameState {
  users: User[];
  gameTime: number;
  lastTickTime: string;
  announcements: Announcement[];
}

export interface Announcement {
  id: string;
  type: 'info' | 'warning' | 'event' | 'market';
  message: string;
  timestamp: string;
}

export const JWT_SECRET = process.env.JWT_SECRET || 'space-colony-secret-key-2024';
export const TOKEN_EXPIRY = '7d';
