'use client';

import { Heading, Label, Stack, Text } from '@primer/react';
import { useRouter } from 'next/navigation';
import ChangePasswordForm from '@/components/features/ChangePasswordForm';
import LogoutButton from '@/components/features/LogoutButton';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';
import { ROLE_LABELS, ROLE_VARIANTS } from '@/lib/groups';
import styles from '../layout.module.css';

export default function ProfilePage() {
  const router = useRouter();
  const { status, user, error, reload } = useUser();

  return (
    <>
      <PageHeader title="Perfil" />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack gap="spacious" className={styles.section}>
          <Stack gap="condensed" className={styles.card}>
            <Heading as="h2" variant="small">
              {user.name}
            </Heading>
            <Text as="p" className={styles.muted}>
              @{user.username}
            </Text>
            <Text as="p" className={styles.muted}>
              {user.email}
            </Text>
            <Stack direction="horizontal" align="center" gap="condensed" wrap="wrap">
              {user.membership ? (
                <>
                  <Label variant={ROLE_VARIANTS[user.membership.role]}>
                    {ROLE_LABELS[user.membership.role]}
                  </Label>
                  <Text>em {user.membership.groupName}</Text>
                </>
              ) : (
                <Text className={styles.muted}>Sem grupo</Text>
              )}
            </Stack>
          </Stack>

          <div className={styles.card}>
            <ChangePasswordForm onSessionExpired={() => router.replace('/login')} />
          </div>

          <LogoutButton />
        </Stack>
      )}
    </>
  );
}
