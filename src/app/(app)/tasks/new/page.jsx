'use client';

import TaskForm from '@/components/features/TaskForm';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';
import styles from '../../layout.module.css';

export default function NewTaskPage() {
  const { status, user, error, reload } = useUser();
  const groupId = user?.membership?.groupId;

  return (
    <>
      <PageHeader title="Nova tarefa" />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : groupId ? (
        <div className={`${styles.section} ${styles.narrow}`}>
          <TaskForm groupId={groupId} userId={user.id} />
        </div>
      ) : (
        <WelcomeState />
      )}
    </>
  );
}
