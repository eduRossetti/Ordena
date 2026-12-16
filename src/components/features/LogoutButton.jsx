'use client';

import { SignOutIcon } from '@primer/octicons-react';
import { Button } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import { clearCachedUser } from '@/lib/userCache';
import styles from './LogoutButton.module.css';

export default function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const pendingRef = useRef(false);
  const bannerRef = useRef(null);

  async function handleLogout() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);

    const result = await apiFetch('/sessions', { method: 'DELETE' });
    if (result.ok) {
      clearCachedUser();
      // `replace` tira o Perfil do histórico: "voltar" não leva de volta à área logada.
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setPending(false);
    setError(result.error);
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  return (
    <div className={error ? `${styles.wrapper} ${styles.withError}` : styles.wrapper}>
      {error ? (
        <StatusBanner ref={bannerRef} variant="critical" title={error.message}>
          {error.action}
        </StatusBanner>
      ) : null}
      <Button
        type="button"
        size="large"
        variant="default"
        leadingVisual={SignOutIcon}
        loading={pending}
        loadingAnnouncement="Saindo"
        onClick={handleLogout}
        className={styles.button}
      >
        Sair
      </Button>
    </div>
  );
}
