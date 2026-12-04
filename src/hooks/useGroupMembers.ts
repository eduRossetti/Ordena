'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import type { ApiErrorBody, GroupMember } from '@/types/api';

export type UseGroupMembersResult =
  | { status: 'loading'; members: GroupMember[]; error: null; reload: () => void }
  | { status: 'ready'; members: GroupMember[]; error: null; reload: () => void }
  | { status: 'error'; members: GroupMember[]; error: ApiErrorBody; reload: () => void };

type MembersState =
  | {
      status: 'loading';
      members: GroupMember[];
      error: null;
      groupId: string | null;
      loadedKey: string | null;
    }
  | {
      status: 'ready';
      members: GroupMember[];
      error: null;
      groupId: string;
      loadedKey: string;
    }
  | {
      status: 'error';
      members: GroupMember[];
      error: ApiErrorBody;
      groupId: string;
      loadedKey: string;
    };

/**
 * Membros do grupo (`GET /groups/:groupId/members`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', members, error, reload }`.
 */
export function useGroupMembers(groupId: string | null | undefined): UseGroupMembersResult {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<MembersState>({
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

    apiFetch<GroupMember[]>(`/groups/${groupId}/members`, { signal: controller.signal })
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
    if (state.status === 'ready') {
      return { status: 'ready', members: state.members, error: null, reload };
    }
    if (state.status === 'error') {
      return { status: 'error', members: state.members, error: state.error, reload };
    }
  }

  return { status: 'loading', members: [], error: null, reload };
}
