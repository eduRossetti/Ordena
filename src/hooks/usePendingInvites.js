'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/**
 * Convites pendentes do grupo (`GET /groups/:groupId/invites`, só OWNER/ADMIN).
 * Devolve `{ status: 'loading' | 'ready' | 'error', invites, error, reload }`.
 */
export function usePendingInvites(groupId) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    invites: [],
    error: null,
    loadedKey: null,
  });

  const requestKey = groupId ? `${groupId}:${reloadCount}` : null;

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!requestKey) return undefined;

    const controller = new AbortController();

    apiFetch(`/groups/${groupId}/invites`, { signal: controller.signal })
      .then((result) => {
        if (result.ok) {
          setState({ status: 'ready', invites: result.data, error: null, loadedKey: requestKey });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({ status: 'error', invites: [], error: result.error, loadedKey: requestKey });
        }
      })
      .catch(() => {
        // Abortado ao mudar de grupo, recarregar ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [groupId, requestKey, router]);

  if (state.loadedKey === requestKey) {
    return { status: state.status, invites: state.invites, error: state.error, reload };
  }

  return { status: 'loading', invites: [], error: null, reload };
}
