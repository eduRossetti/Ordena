'use client';

import { CheckIcon } from '@primer/octicons-react';
import { Button, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import type { ApiErrorBody, Task } from '@/types/api';
import styles from './TaskStatusButton.module.css';

type Props = {
  groupId: string;
  task: Task;
  onUpdated: (nextTask: Task) => void;
  onNotFound?: (error: ApiErrorBody) => void;
  disabled?: boolean;
};

export default function TaskStatusButton({
  groupId,
  task,
  onUpdated,
  onNotFound,
  disabled = false,
}: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [apiError, setApiError] = useState<ApiErrorBody | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const pendingRef = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const isDone = task.status === 'DONE';

  async function handleToggle() {
    if (pendingRef.current || disabled) return;

    const nextStatus = isDone ? 'TODO' : 'DONE';
    pendingRef.current = true;
    setPending(true);
    setApiError(null);
    setStatusMessage('');

    const result = await apiFetch<Task>(`/groups/${groupId}/tasks/${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });

    pendingRef.current = false;
    setPending(false);

    if (result.ok) {
      onUpdated(result.data);
      setStatusMessage(
        result.data.status === 'DONE' ? 'Tarefa marcada como feita.' : 'Tarefa reaberta.',
      );
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    if (result.status === 404) {
      onNotFound?.(result.error);
      return;
    }

    setApiError(result.error);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  return (
    <Stack gap="condensed" className={styles.wrapper}>
      {apiError ? (
        <StatusBanner ref={alertRef} variant="critical" title={apiError.message}>
          {apiError.action}
        </StatusBanner>
      ) : null}

      <Button
        type="button"
        variant={isDone ? 'default' : 'primary'}
        size="large"
        block
        leadingVisual={isDone ? undefined : CheckIcon}
        loading={pending}
        loadingAnnouncement="Salvando status"
        disabled={disabled}
        onClick={handleToggle}
        className={styles.button}
      >
        {isDone ? 'Reabrir tarefa' : 'Marcar como feita'}
      </Button>

      <p role="status" className={styles.srOnly}>
        {statusMessage}
      </p>
    </Stack>
  );
}
