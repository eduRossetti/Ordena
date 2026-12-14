'use client';

import { Heading, Label, LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useEffect, useRef, useState } from 'react';
import TaskManageActions from '@/components/features/TaskManageActions';
import TaskStatusButton from '@/components/features/TaskStatusButton';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import StatusBanner from '@/components/ui/StatusBanner';
import { useTask } from '@/hooks/useTask';
import { useUser } from '@/hooks/useUser';
import { formatRecurrence } from '@/lib/recurrence';
import {
  PRIORITY_LABELS,
  PRIORITY_VARIANTS,
  STATUS_LABELS,
  STATUS_VARIANTS,
  canManageTask,
  formatDateTime,
  formatDueDate,
} from '@/lib/tasks';
import styles from './TaskDetail.module.css';

function PersonLine({ name, username, isCurrentUser }) {
  return (
    <span className={styles.person}>
      <span className={styles.personName}>{isCurrentUser ? `${name} (você)` : name}</span>
      <span className={styles.personUsername}>@{username}</span>
    </span>
  );
}

export default function TaskDetail({ groupId, taskId, user }) {
  const userId = user?.id;
  const { status, task, error, reload, setTask } = useTask(groupId, taskId);
  const { reload: reloadUser } = useUser();
  const [notFoundError, setNotFoundError] = useState(null);
  const [manageError, setManageError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const manageErrorRef = useRef(null);
  const isNotFound = Boolean(notFoundError) || (status === 'error' && error?.statusCode === 404);

  // Status salvo com sucesso: um erro antigo de editar/apagar não vale mais.
  function handleStatusUpdated(nextTask) {
    setTask(nextTask);
    setManageError(null);
  }

  function handleManageError(nextError) {
    setManageError(nextError);
    requestAnimationFrame(() => manageErrorRef.current?.focus());
  }

  // O 404 também vem de "Grupo não encontrado" (a pessoa saiu ou foi removida do grupo):
  // atualiza o usuário para a tela refletir o `membership` real em vez de repetir o erro.
  useEffect(() => {
    if (isNotFound) reloadUser();
  }, [isNotFound, reloadUser]);

  if (isNotFound) {
    return (
      <ErrorState error={notFoundError ?? error}>
        <LinkButton as={NextLink} href="/" size="large" className={styles.backToList}>
          Voltar para a lista
        </LinkButton>
      </ErrorState>
    );
  }

  if (status === 'loading') {
    return <LoadingState label="Carregando tarefa…" />;
  }

  if (status === 'error') {
    return <ErrorState error={error} onRetry={reload} />;
  }

  const recurrenceLabel = formatRecurrence(task.recurrenceDays);
  const isRecurring = Boolean(recurrenceLabel);
  const notToday = isRecurring && task.occursToday === false;
  const statusLabel = isRecurring
    ? notToday
      ? 'Hoje não'
      : task.status === 'DONE'
        ? 'Feita hoje'
        : 'A fazer hoje'
    : (STATUS_LABELS[task.status] ?? task.status);
  const statusVariant = notToday ? 'secondary' : (STATUS_VARIANTS[task.status] ?? 'secondary');
  const priorityLabel = PRIORITY_LABELS[task.priority] ?? task.priority;
  const dueDate = formatDueDate(task.dueDate);
  const createdAt = formatDateTime(task.createdAt);
  const completedAt = formatDateTime(task.completedAt);
  const canManage = canManageTask(task, user);

  return (
    <article className={styles.article}>
      {/* Ordem do DOM = ordem no celular (leitura e Tab). No desktop o grid só posiciona. */}
      <div className={styles.header}>
        <Heading as="h2" variant="medium" className={styles.title}>
          {task.title}
        </Heading>

        <div className={styles.labels}>
          <Label variant={statusVariant}>{statusLabel}</Label>
          <Label variant={PRIORITY_VARIANTS[task.priority] ?? 'secondary'}>
            Prioridade {priorityLabel.toLowerCase()}
          </Label>
        </div>
      </div>

      <section aria-label="Descrição" className={styles.descriptionBox}>
        {task.description ? (
          <p className={styles.description}>{task.description}</p>
        ) : (
          <p className={styles.mutedText}>Sem descrição</p>
        )}
      </section>

      <dl className={styles.meta}>
        {isRecurring ? (
          <div className={styles.metaRow}>
            <dt className={styles.metaLabel}>Repete</dt>
            <dd className={styles.metaValue}>{recurrenceLabel}</dd>
          </div>
        ) : (
          <div className={styles.metaRow}>
            <dt className={styles.metaLabel}>Data de entrega</dt>
            <dd className={styles.metaValue}>
              {dueDate ?? <span className={styles.muted}>Sem data</span>}
            </dd>
          </div>
        )}

        <div className={styles.metaRow}>
          <dt className={styles.metaLabel}>Responsáveis</dt>
          <dd className={styles.metaValue}>
            {Array.isArray(task.assignees) && task.assignees.length > 0 ? (
              <ul className={styles.personList}>
                {task.assignees.map((assignee) => (
                  <li key={assignee.userId} className={styles.personItem}>
                    <PersonLine
                      name={assignee.name}
                      username={assignee.username}
                      isCurrentUser={assignee.userId === userId}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <span className={styles.muted}>Sem responsável</span>
            )}
          </dd>
        </div>

        <div className={styles.metaRow}>
          <dt className={styles.metaLabel}>Criada por</dt>
          <dd className={styles.metaValue}>
            {task.createdBy ? (
              <PersonLine
                name={task.createdBy.name}
                username={task.createdBy.username}
                isCurrentUser={task.createdBy.id === userId}
              />
            ) : (
              <span className={styles.muted}>Conta excluída</span>
            )}
          </dd>
        </div>

        <div className={styles.metaRow}>
          <dt className={styles.metaLabel}>Criada em</dt>
          <dd className={styles.metaValue}>{createdAt ?? '—'}</dd>
        </div>

        {completedAt ? (
          <div className={styles.metaRow}>
            <dt className={styles.metaLabel}>Concluída em</dt>
            <dd className={styles.metaValue}>{completedAt}</dd>
          </div>
        ) : null}
      </dl>

      <div className={styles.actionsSection}>
        <TaskStatusButton
          groupId={groupId}
          task={task}
          onUpdated={handleStatusUpdated}
          onNotFound={setNotFoundError}
          onReload={reload}
          disabled={deleting && canManage}
        />

        {manageError ? (
          <StatusBanner ref={manageErrorRef} variant="critical" title={manageError.message}>
            {manageError.action}
          </StatusBanner>
        ) : null}

        {canManage ? (
          <TaskManageActions
            groupId={groupId}
            task={task}
            onError={handleManageError}
            onClearError={() => setManageError(null)}
            onPendingChange={setDeleting}
          />
        ) : null}
      </div>
    </article>
  );
}
