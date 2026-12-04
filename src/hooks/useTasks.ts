'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { reuseLoadedTasks } from '@/lib/tasks';
import type { ApiErrorBody, Task, TaskStatus } from '@/types/api';

export type UseTasksResult =
  | {
      status: 'loading';
      tasks: Task[];
      error: null;
      refreshing: false;
      reload: () => void;
    }
  | {
      status: 'ready';
      tasks: Task[];
      error: null;
      refreshing: boolean;
      reload: () => void;
    }
  | {
      status: 'error';
      tasks: Task[];
      error: ApiErrorBody;
      refreshing: false;
      reload: () => void;
    };

type TasksState =
  | {
      status: 'loading';
      tasks: Task[];
      error: null;
      groupId: string | null;
      loadedKey: string | null;
      loadedStatus: TaskStatus | null;
    }
  | {
      status: 'ready';
      tasks: Task[];
      error: null;
      groupId: string;
      loadedKey: string;
      loadedStatus: TaskStatus | null;
    }
  | {
      status: 'error';
      tasks: Task[];
      error: ApiErrorBody;
      groupId: string;
      loadedKey: string;
      loadedStatus: TaskStatus | null;
    };

/**
 * Tarefas do grupo (`GET /groups/:groupId/tasks[?status=]`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', tasks, error, refreshing, reload }`.
 * Enquanto busca de novo, mantém a lista anterior só se ela serve ao novo filtro
 * (`refreshing: true`); senão volta para 'loading', e um erro antigo também não fica na tela.
 */
export function useTasks(
  groupId: string | null | undefined,
  { status = null }: { status?: TaskStatus | null } = {},
): UseTasksResult {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<TasksState>({
    status: 'loading',
    tasks: [],
    error: null,
    groupId: null,
    loadedKey: null,
    loadedStatus: null,
  });

  const requestKey = groupId ? `${groupId}:${status ?? ''}:${reloadCount}` : null;

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!groupId || !requestKey) return undefined;

    const controller = new AbortController();
    const query = status ? `?status=${encodeURIComponent(status)}` : '';

    apiFetch<Task[]>(`/groups/${groupId}/tasks${query}`, { signal: controller.signal })
      .then((result) => {
        if (result.ok) {
          setState({
            status: 'ready',
            tasks: result.data,
            error: null,
            groupId,
            loadedKey: requestKey,
            loadedStatus: status,
          });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({
            status: 'error',
            tasks: [],
            error: result.error,
            groupId,
            loadedKey: requestKey,
            loadedStatus: status,
          });
        }
      })
      .catch(() => {
        // Abortado ao trocar filtro, mudar de grupo ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [groupId, status, requestKey, router]);

  const current = state.groupId === groupId && state.loadedKey === requestKey;
  if (current) {
    if (state.status === 'ready') {
      return { status: 'ready', tasks: state.tasks, error: null, refreshing: false, reload };
    }
    if (state.status === 'error') {
      return { status: 'error', tasks: state.tasks, error: state.error, refreshing: false, reload };
    }
  }

  // Resposta do pedido atual ainda não chegou.
  if (state.groupId === groupId && state.status === 'ready') {
    const reused = reuseLoadedTasks(state.tasks, state.loadedStatus, status);
    if (reused) return { status: 'ready', tasks: reused, error: null, refreshing: true, reload };
  }
  return { status: 'loading', tasks: [], error: null, refreshing: false, reload };
}
