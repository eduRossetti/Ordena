'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { UserContext, type UserContextValue } from '@/hooks/useUser';
import { apiFetch, type ApiResult } from '@/lib/api';
import type { ApiErrorBody, CurrentUser } from '@/types/api';

type UserState =
  | { status: 'loading'; user: null; error: null; refreshing: boolean }
  | { status: 'ready'; user: CurrentUser; error: null; refreshing: boolean }
  | { status: 'error'; user: null; error: ApiErrorBody; refreshing: boolean };

type ReloadResolver = (result: ApiResult<CurrentUser> | null) => void;

type Props = {
  children: ReactNode;
};

export default function UserProvider({ children }: Props) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<UserState>({
    status: 'loading',
    user: null,
    error: null,
    refreshing: false,
  });
  const pendingResolversRef = useRef<ReloadResolver[]>([]);

  const reload = useCallback(() => {
    return new Promise<ApiResult<CurrentUser> | null>((resolve) => {
      pendingResolversRef.current.push(resolve);
      // Com dados já carregados, mantém a tela (status 'ready') e só marca `refreshing`.
      setState((current) =>
        current.status === 'ready'
          ? { ...current, refreshing: true }
          : { status: 'loading', user: null, error: null, refreshing: false },
      );
      setReloadCount((count) => count + 1);
    });
  }, []);

  useEffect(() => {
    // O array é o mesmo durante toda a vida do provider (só é esvaziado com `splice`).
    const resolvers = pendingResolversRef.current;
    return () => {
      // Desmontou: quem espera recebe `null` e não deve navegar (`reload()` só devolve
      // o resultado de `GET /user` quando a resposta chegou de fato).
      for (const resolve of resolvers.splice(0)) resolve(null);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    function flushResolvers(result: ApiResult<CurrentUser>) {
      const resolvers = pendingResolversRef.current.splice(0);
      for (const resolve of resolvers) resolve(result);
    }

    apiFetch<CurrentUser>('/user', { signal: controller.signal })
      .then((result) => {
        // Abortado por um reload mais novo: a resposta é velha, só a mais recente vale.
        if (controller.signal.aborted) return;
        if (result.ok) {
          setState({ status: 'ready', user: result.data, error: null, refreshing: false });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({ status: 'error', user: null, error: result.error, refreshing: false });
        }
        flushResolvers(result);
      })
      .catch(() => {
        // Abortado ao desmontar ou ao recarregar: se foi outro reload, os resolvers
        // ficam na fila e serão concluídos quando a requisição mais recente terminar.
      });

    return () => controller.abort();
  }, [reloadCount, router]);

  const value = useMemo<UserContextValue>(() => ({ ...state, reload }), [state, reload]);

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}
