'use client';

import { Button, Stack } from '@primer/react';
import StatusBanner from '@/components/ui/StatusBanner';
import styles from './ErrorState.module.css';

export default function ErrorState({
  error,
  onRetry,
  retryLabel = 'Tentar novamente',
  children,
  className,
}) {
  return (
    <Stack
      gap="normal"
      className={className ? `${styles.container} ${className}` : styles.container}
    >
      <StatusBanner variant="critical" title={error?.message ?? 'Não foi possível carregar.'}>
        {error?.action ?? 'Tente novamente em instantes.'}
      </StatusBanner>
      {children}
      {onRetry ? (
        <Button type="button" size="large" onClick={onRetry} className={styles.retry}>
          {retryLabel}
        </Button>
      ) : null}
    </Stack>
  );
}
