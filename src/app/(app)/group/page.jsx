'use client';

import GroupDetails from '@/components/features/GroupDetails';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';

export default function GroupPage() {
  const { status, user, error, reload } = useUser();
  const groupId = user?.membership?.groupId;

  return (
    <>
      {groupId && status === 'ready' ? (
        // O cabeçalho (com a engrenagem do grupo) é renderizado pelo `GroupDetails`.
        <GroupDetails groupId={groupId} userId={user.id} />
      ) : (
        <>
          <PageHeader title="Grupo" />
          {status === 'loading' ? (
            <LoadingState />
          ) : status === 'error' ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            <WelcomeState />
          )}
        </>
      )}
    </>
  );
}
