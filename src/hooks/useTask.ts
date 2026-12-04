'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import type { ApiErrorBody, Task } from '@/types/api';

export type UseTaskResult =
  | {
      status: 'loading';
      task: null;
      error: null;
      reload: () => void;
      setTask: (nextTask: Task) => void;
    }
  | {
      status: 'ready';
      task: Task;
      error: null;
      reload: () => void;
      setTask: (nextTask: Task) => void;
    }
  | {
      status: 'error';
      task: null;
      error: ApiErrorBody;
      reload: () => void;
      setTask: (nextTask: Task) => void;
    };

type TaskState =
  | { status: 'loading'; task: null; error: null; loadedKey: string | null }
  | { status: 'ready'; task: Task; error: null; loadedKey: string }
  | { status: 'error'; task: null; error: ApiErrorBody; loadedKey: string };

/**
 * Detalhe de uma tarefa (`GET /groups/:groupId/tasks/:taskId`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', task, error, reload, setTask }`.
 * `setTask` atualiza a tarefa em memória (ex.: resposta do `PATCH`), sem refazer o `GET`.
 */
export function useTask(
  groupId: string | null | undefined,
  taskId: string | null | undefined,
): UseTaskResult {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<TaskState>({
    status: 'loading',
    task: null,
    error: null,
    loadedKey: null,
  });

  const requestKey = groupId && taskId ? `${groupId}:${taskId}:${reloadCount}` : null;

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  const setTask = useCallback(
    (nextTask: Task) => {
      if (!requestKey) return;
      setState({
        status: 'ready',
        task: nextTask,
        error: null,
        loadedKey: requestKey,
      });
    },
    [requestKey],
  );

  useEffect(() => {
    if (!groupId || !taskId || !requestKey) return undefined;

    const controller = new AbortController();

    apiFetch<Task>(`/groups/${groupId}/tasks/${encodeURIComponent(taskId)}`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (result.ok) {
          setState({
            status: 'ready',
            task: result.data,
            error: null,
            loadedKey: requestKey,
          });
        } else if (result.status === 401) {
          router.replace('/login');
        } else {
          setState({
            status: 'error',
            task: null,
            error: result.error,
            loadedKey: requestKey,
          });
        }
      })
      .catch(() => {
        // Abortado ao mudar de tarefa, grupo, recarregar ou desmontar: descarta resposta velha.
      });

    return () => controller.abort();
  }, [groupId, taskId, requestKey, router]);

  if (requestKey && state.loadedKey === requestKey) {
    if (state.status === 'ready') {
      return { status: 'ready', task: state.task, error: null, reload, setTask };
    }
    if (state.status === 'error') {
      return { status: 'error', task: null, error: state.error, reload, setTask };
    }
  }

  return { status: 'loading', task: null, error: null, reload, setTask };
}
