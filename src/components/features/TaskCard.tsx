'use client';

import { PersonIcon } from '@primer/octicons-react';
import { Label, Text } from '@primer/react';
import NextLink from 'next/link';
import {
  PRIORITY_LABELS,
  PRIORITY_VARIANTS,
  STATUS_LABELS,
  STATUS_VARIANTS,
  formatAssignees,
} from '@/lib/tasks';
import type { Task } from '@/types/api';
import styles from './TaskCard.module.css';

type Props = {
  task: Task;
};

export default function TaskCard({ task }: Props) {
  const statusLabel = STATUS_LABELS[task.status] ?? task.status;
  const priorityLabel = PRIORITY_LABELS[task.priority] ?? task.priority;
  const assigneesSummary = formatAssignees(task.assignees);
  const fullAssignees =
    Array.isArray(task.assignees) && task.assignees.length > 0
      ? task.assignees.map((assignee) => assignee.name).join(', ')
      : 'Sem responsável';

  const ariaLabel = `${task.title}. Status: ${statusLabel}. Prioridade: ${priorityLabel}. Responsáveis: ${fullAssignees}.`;

  return (
    <NextLink href={`/tasks/${task.id}`} aria-label={ariaLabel} className={styles.card}>
      <Text as="span" weight="semibold" className={styles.title}>
        {task.title}
      </Text>

      <div className={styles.labels} aria-hidden="true">
        <Label variant={STATUS_VARIANTS[task.status] ?? 'secondary'}>{statusLabel}</Label>
        <Label variant={PRIORITY_VARIANTS[task.priority] ?? 'secondary'}>
          Prioridade {priorityLabel.toLowerCase()}
        </Label>
      </div>

      <div className={styles.assignees} aria-hidden="true">
        <PersonIcon size={14} className={styles.assigneeIcon} />
        <span className={styles.assigneeText}>{assigneesSummary}</span>
      </div>
    </NextLink>
  );
}
