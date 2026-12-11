'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/**
 * Dados do grupo (`GET /groups/:groupId`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', group, error, reload }`.
 */
export function useGroup(groupId) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    group: null,
    error: null,
    loadedKey: null,
  });

  const requestKey = groupId ? `${groupId}:${reloadCount}` : null;

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!groupId || !requestKey) return undefined;

    const controller = new AbortController();

    apiFetch(`/groups/${groupId}`, { signal: controller.signal })
      .then((result) => {
        if (result.ok) {
          setState({
            status: 'ready',
            group: result.data,
            error: null,
            loadedKey: requestKey,
          });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({
            status: 'error',
            group: null,
            error: result.error,
            loadedKey: requestKey,
          });
        }
      })
      .catch(() => {
        // Abortado ao mudar de grupo, recarregar ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [groupId, requestKey, router]);

  if (requestKey && state.loadedKey === requestKey) {
    return { status: state.status, group: state.group, error: state.error, reload };
  }

  return { status: 'loading', group: null, error: null, reload };
}
