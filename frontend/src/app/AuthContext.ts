import { createContext } from 'react';
import type { SessionUser } from './authStorage';

export interface AuthContextValue {
  user: SessionUser | null;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue>({ user: null, logout: () => {} });
