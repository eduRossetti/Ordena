'use client';

import { ArrowLeftIcon } from '@primer/octicons-react';
import { IconButton } from '@primer/react';
import { useParams, useRouter } from 'next/navigation';
import TaskDetail from '@/components/features/TaskDetail';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';
import { canGoBackInApp } from '@/lib/navigation';
import layoutStyles from '../../layout.module.css';
import styles from './page.module.css';

export default function TaskDetailPage() {
  const router = useRouter();
  const params = useParams<{ taskId?: string }>();
  const taskId = typeof params?.taskId === 'string' ? params.taskId : '';
  const { status, user, error, reload } = useUser();
  const groupId = user?.membership?.groupId;

  function handleBack() {
    if (canGoBackInApp()) {
      router.back();
    } else {
      router.push('/');
    }
  }

  return (
    <>
      <PageHeader
        title="Tarefa"
        leadingAction={
          <IconButton
            type="button"
            icon={ArrowLeftIcon}
            variant="invisible"
            size="large"
            aria-label="Voltar"
            tooltipDirection="se"
            onClick={handleBack}
            className={styles.backButton}
          />
        }
      />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : groupId ? (
        <div className={layoutStyles.section}>
          <TaskDetail key={taskId} groupId={groupId} taskId={taskId} user={user} />
        </div>
      ) : (
        <WelcomeState />
      )}
    </>
  );
}
