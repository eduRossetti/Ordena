'use client';

import { createContext, useContext } from 'react';
import type { ApiResult } from '@/lib/api';
import type { ApiErrorBody, CurrentUser } from '@/types/api';

export type ReloadUser = () => Promise<ApiResult<CurrentUser> | null>;

export type UserContextValue =
  | { status: 'loading'; user: null; error: null; refreshing: boolean; reload: ReloadUser }
  | { status: 'ready'; user: CurrentUser; error: null; refreshing: boolean; reload: ReloadUser }
  | { status: 'error'; user: null; error: ApiErrorBody; refreshing: boolean; reload: ReloadUser };

export const UserContext = createContext<UserContextValue | null>(null);

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser deve ser usado dentro de UserProvider.');
  }
  return context;
}
