'use client';

import { ChecklistIcon } from '@primer/octicons-react';
import { Button } from '@primer/react';
import { useRouter, useSearchParams } from 'next/navigation';
import TaskFilters from '@/components/features/TaskFilters';
import TaskList from '@/components/features/TaskList';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import { useTasks } from '@/hooks/useTasks';
import { DEFAULT_STATUS_FILTER, filterMine, parseStatusFilter } from '@/lib/tasks';
import type { TaskStatus } from '@/types/api';
import styles from './GroupTasks.module.css';

type Props = {
  groupId: string;
  userId: string;
};

export default function GroupTasks({ groupId, userId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const statusFilter = parseStatusFilter(searchParams.get('status'));
  const mineOnly = searchParams.get('mine') === '1';

  const { status, tasks, error, refreshing, reload } = useTasks(groupId, {
    status: statusFilter,
  });

  const visibleTasks = mineOnly ? filterMine(tasks, userId) : tasks;

  function updateFilters({
    status: nextStatus,
    mine: nextMine,
  }: {
    status: TaskStatus;
    mine: boolean;
  }) {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== DEFAULT_STATUS_FILTER) {
      params.set('status', nextStatus);
    }
    if (nextMine) params.set('mine', '1');
    const query = params.toString();
    router.replace(query ? `/?${query}` : '/', { scroll: false });
  }

  function handleStatusChange(nextStatus: TaskStatus) {
    updateFilters({ status: nextStatus, mine: mineOnly });
  }

  function handleMineChange(nextMine: boolean) {
    updateFilters({ status: statusFilter, mine: nextMine });
  }

  function handleClearFilters() {
    updateFilters({ status: DEFAULT_STATUS_FILTER, mine: false });
  }

  return (
    <div className={styles.container}>
      <TaskFilters
        status={statusFilter}
        mine={mineOnly}
        onStatusChange={handleStatusChange}
        onMineChange={handleMineChange}
      />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : visibleTasks.length === 0 ? (
        mineOnly ? (
          <EmptyState
            icon={ChecklistIcon}
            title="Nenhuma tarefa com esses filtros"
            description="Ajuste ou limpe os filtros para ver outras tarefas do grupo."
          >
            <Button
              type="button"
              size="large"
              onClick={handleClearFilters}
              className={styles.clearButton}
            >
              Limpar filtros
            </Button>
          </EmptyState>
        ) : statusFilter === 'DONE' ? (
          <EmptyState
            icon={ChecklistIcon}
            title="Nenhuma tarefa feita"
            description="As tarefas concluídas pelo grupo aparecerão aqui."
          />
        ) : (
          <EmptyState
            icon={ChecklistIcon}
            title="Nenhuma tarefa a fazer"
            description="Quando alguém criar uma tarefa neste grupo, ela aparecerá aqui."
          />
        )
      ) : (
        <TaskList tasks={visibleTasks} refreshing={refreshing} />
      )}
    </div>
  );
}
