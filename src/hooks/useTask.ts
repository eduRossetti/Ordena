'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/**
 * Detalhe de uma tarefa (`GET /groups/:groupId/tasks/:taskId`).
 * Devolve `{ status: 'loading' | 'ready' | 'error', task, error, reload, setTask }`.
 * `setTask` atualiza a tarefa em memória (ex.: resposta do `PATCH`), sem refazer o `GET`.
 */
export function useTask(groupId, taskId) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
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
    (nextTask) => {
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

    apiFetch(`/groups/${groupId}/tasks/${encodeURIComponent(taskId)}`, {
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
    return {
      status: state.status,
      task: state.task,
      error: state.error,
      reload,
      setTask,
    };
  }

  return { status: 'loading', task: null, error: null, reload, setTask };
}
