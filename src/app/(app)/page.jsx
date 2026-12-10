'use client';

import { Suspense } from 'react';
import GroupTasks from '@/components/features/GroupTasks';
import TasksHeader from '@/components/features/TasksHeader';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import { useUser } from '@/hooks/useUser';

export default function TasksPage() {
  const { status, user, error, reload } = useUser();
  const groupId = user?.membership?.groupId;

  return (
    <>
      <TasksHeader canCreate={Boolean(groupId)} />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : groupId ? (
        <Suspense fallback={<LoadingState />}>
          <GroupTasks groupId={groupId} userId={user.id} />
        </Suspense>
      ) : (
        <WelcomeState />
      )}
    </>
  );
}
