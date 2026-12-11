'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/**
 * Membros do grupo (`GET /groups/:groupId/members`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', members, error, reload }`.
 */
export function useGroupMembers(groupId) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    members: [],
    error: null,
    groupId: null,
    loadedKey: null,
  });

  const requestKey = groupId ? `${groupId}:${reloadCount}` : null;

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!groupId || !requestKey) return undefined;

    const controller = new AbortController();

    apiFetch(`/groups/${groupId}/members`, { signal: controller.signal })
      .then((result) => {
        if (result.ok) {
          setState({
            status: 'ready',
            members: result.data,
            error: null,
            groupId,
            loadedKey: requestKey,
          });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({
            status: 'error',
            members: [],
            error: result.error,
            groupId,
            loadedKey: requestKey,
          });
        }
      })
      .catch(() => {
        // Abortado ao mudar de grupo, recarregar ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [groupId, requestKey, router]);

  if (state.groupId === groupId && state.loadedKey === requestKey) {
    return {
      status: state.status,
      members: state.members,
      error: state.error,
      reload,
    };
  }

  // Recarga do mesmo grupo (ex.: depois de remover alguém): mantém a lista antiga na tela até a
  // nova chegar, em vez de piscar "carregando".
  if (state.groupId === groupId && state.status === 'ready') {
    return { status: 'ready', members: state.members, error: null, reload };
  }

  return { status: 'loading', members: [], error: null, reload };
}
