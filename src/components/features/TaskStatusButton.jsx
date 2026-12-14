'use client';

import { CheckIcon } from '@primer/octicons-react';
import { Button, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import { nextOccurrence } from '@/lib/recurrence';
import styles from './TaskStatusButton.module.css';

export default function TaskStatusButton({
  groupId,
  task,
  onUpdated,
  onNotFound,
  onReload,
  disabled = false,
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const pendingRef = useRef(false);
  const alertRef = useRef(null);

  const isRecurring = Array.isArray(task.recurrenceDays) && task.recurrenceDays.length > 0;
  const notToday = isRecurring && task.occursToday === false;
  const isDone = task.status === 'DONE';
  const nextDay = notToday ? nextOccurrence(task.recurrenceDays) : null;

  const buttonLabel = notToday
    ? nextDay
      ? `Não acontece hoje. Próxima: ${nextDay}.`
      : 'Não acontece hoje.'
    : isRecurring
      ? isDone
        ? 'Desfazer conclusão de hoje'
        : 'Marcar como feita hoje'
      : isDone
        ? 'Reabrir tarefa'
        : 'Marcar como feita';

  async function handleToggle() {
    if (pendingRef.current || disabled || notToday) return;

    const nextStatus = isDone ? 'TODO' : 'DONE';
    pendingRef.current = true;
    setPending(true);
    setApiError(null);
    setStatusMessage('');

    const result = await apiFetch(`/groups/${groupId}/tasks/${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });

    pendingRef.current = false;
    setPending(false);

    if (result.ok) {
      onUpdated(result.data);
      const nextIsDone = result.data.status === 'DONE';
      setStatusMessage(
        isRecurring
          ? nextIsDone
            ? 'Tarefa marcada como feita hoje.'
            : 'Conclusão de hoje desfeita.'
          : nextIsDone
            ? 'Tarefa marcada como feita.'
            : 'Tarefa reaberta.',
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

    if (result.status === 409) {
      onReload?.();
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
        variant={isDone || notToday ? 'default' : 'primary'}
        size="large"
        block
        leadingVisual={isDone || notToday ? undefined : CheckIcon}
        loading={pending}
        loadingAnnouncement="Salvando status"
        disabled={disabled || notToday}
        onClick={handleToggle}
        className={styles.button}
      >
        {buttonLabel}
      </Button>

      <p role="status" className={styles.srOnly}>
        {statusMessage}
      </p>
    </Stack>
  );
}
