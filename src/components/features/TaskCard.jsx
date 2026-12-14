'use client';

import { PersonIcon, SyncIcon } from '@primer/octicons-react';
import { Label, Text } from '@primer/react';
import NextLink from 'next/link';
import { formatRecurrence } from '@/lib/recurrence';
import {
  PRIORITY_LABELS,
  PRIORITY_VARIANTS,
  STATUS_LABELS,
  STATUS_VARIANTS,
  formatAssignees,
} from '@/lib/tasks';
import styles from './TaskCard.module.css';

export default function TaskCard({ task }) {
  const recurrenceLabel = formatRecurrence(task.recurrenceDays);
  const notToday = task.occursToday === false;
  const statusLabel = notToday ? 'Hoje não' : (STATUS_LABELS[task.status] ?? task.status);
  const statusVariant = notToday ? 'secondary' : (STATUS_VARIANTS[task.status] ?? 'secondary');
  const priorityLabel = PRIORITY_LABELS[task.priority] ?? task.priority;
  const assigneesSummary = formatAssignees(task.assignees);
  const fullAssignees =
    Array.isArray(task.assignees) && task.assignees.length > 0
      ? task.assignees.map((assignee) => assignee.name).join(', ')
      : 'Sem responsável';

  const recurrenceAria = recurrenceLabel ? ` Repete: ${recurrenceLabel}.` : '';
  const ariaLabel = `${task.title}. Status: ${statusLabel}. Prioridade: ${priorityLabel}.${recurrenceAria} Responsáveis: ${fullAssignees}.`;

  return (
    <NextLink href={`/tasks/${task.id}`} aria-label={ariaLabel} className={styles.card}>
      <div className={styles.primary}>
        <Text as="span" weight="semibold" className={styles.title}>
          {task.title}
        </Text>

        <div className={styles.meta} aria-hidden="true">
          {recurrenceLabel ? (
            <span className={styles.metaRow}>
              <SyncIcon size={14} className={styles.metaIcon} />
              <span className={styles.metaText}>{recurrenceLabel}</span>
            </span>
          ) : null}

          <span className={styles.metaRow}>
            <PersonIcon size={14} className={styles.metaIcon} />
            <span className={styles.metaText}>{assigneesSummary}</span>
          </span>
        </div>
      </div>

      <div className={styles.labels} aria-hidden="true">
        <Label variant={statusVariant}>{statusLabel}</Label>
        <Label variant={PRIORITY_VARIANTS[task.priority] ?? 'secondary'}>
          Prioridade {priorityLabel.toLowerCase()}
        </Label>
      </div>
    </NextLink>
  );
}
