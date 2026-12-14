'use client';

import { KeyIcon } from '@primer/octicons-react';
import { Button, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import ChangePasswordDialog from '@/components/features/ChangePasswordDialog';
import LogoutButton from '@/components/features/LogoutButton';
import ProfileInfo from '@/components/features/ProfileInfo';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';
import styles from './page.module.css';

export default function ProfilePage() {
  const router = useRouter();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const passwordButtonRef = useRef(null);
  const { status, user, error, reload } = useUser();

  return (
    <>
      <PageHeader title="Perfil" />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <div className={styles.section}>
          <Stack gap="spacious">
            <ProfileInfo user={user} />

            <div className={styles.actions}>
              <Button
                ref={passwordButtonRef}
                type="button"
                size="large"
                leadingVisual={KeyIcon}
                onClick={() => setPasswordOpen(true)}
                className={styles.action}
              >
                Trocar senha
              </Button>

              <LogoutButton />
            </div>
          </Stack>
        </div>
      )}

      {passwordOpen ? (
        <ChangePasswordDialog
          returnFocusRef={passwordButtonRef}
          onClose={() => setPasswordOpen(false)}
          onSessionExpired={() => router.replace('/login')}
        />
      ) : null}
    </>
  );
}
