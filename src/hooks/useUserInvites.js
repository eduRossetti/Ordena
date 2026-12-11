'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/**
 * Convites pendentes recebidos pela pessoa logada (`GET /user/invites`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', invites, error, reload }`.
 */
export function useUserInvites() {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    invites: [],
    error: null,
    loadedCount: null,
  });

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch('/user/invites', { signal: controller.signal })
      .then((result) => {
        if (result.ok) {
          setState({
            status: 'ready',
            invites: result.data,
            error: null,
            loadedCount: reloadCount,
          });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({ status: 'error', invites: [], error: result.error, loadedCount: reloadCount });
        }
      })
      .catch(() => {
        // Abortado ao recarregar ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [reloadCount, router]);

  // Depois de um `reload`, mantém a lista antiga na tela até a nova chegar (sem piscar "carregando").
  return { status: state.status, invites: state.invites, error: state.error, reload };
}
