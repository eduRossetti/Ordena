'use client';

import type { ReactNode } from 'react';
import { Button, Stack } from '@primer/react';
import StatusBanner from '@/components/ui/StatusBanner';
import type { ApiErrorBody } from '@/types/api';
import styles from './ErrorState.module.css';

type Props = {
  error?: Pick<ApiErrorBody, 'message' | 'action'> | null;
  onRetry?: () => void;
  retryLabel?: string;
  children?: ReactNode;
  className?: string;
};

export default function ErrorState({
  error,
  onRetry,
  retryLabel = 'Tentar novamente',
  children,
  className,
}: Props) {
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
