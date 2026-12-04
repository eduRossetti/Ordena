'use client';

import { PlusIcon } from '@primer/octicons-react';
import { IconButton } from '@primer/react';
import NextLink from 'next/link';
import NotificationBell from '@/components/features/NotificationBell';
import PageHeader from '@/components/ui/PageHeader';
import styles from './TasksHeader.module.css';

type Props = {
  canCreate?: boolean;
  onNotificationsClick?: () => void;
};

export default function TasksHeader({ canCreate = false, onNotificationsClick }: Props) {
  return (
    <PageHeader title="Tarefas">
      <div className={styles.actions}>
        {canCreate ? (
          <IconButton
            as={NextLink}
            href="/tasks/new"
            type={undefined}
            icon={PlusIcon}
            variant="primary"
            size="large"
            aria-label="Nova tarefa"
            tooltipDirection="sw"
            className={styles.createButton}
          />
        ) : null}
        <NotificationBell onClick={onNotificationsClick} />
      </div>
    </PageHeader>
  );
}
