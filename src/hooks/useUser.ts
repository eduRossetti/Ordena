'use client';

import { createContext, useContext } from 'react';
import type { ApiErrorBody, CurrentUser } from '@/types/api';

export type UserContextValue =
  | { status: 'loading'; user: null; error: null; reload: () => void }
  | { status: 'ready'; user: CurrentUser; error: null; reload: () => void }
  | { status: 'error'; user: null; error: ApiErrorBody; reload: () => void };

export const UserContext = createContext<UserContextValue | null>(null);

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser deve ser usado dentro de UserProvider.');
  }
  return context;
}
