'use client';

import { Checkbox, CheckboxGroup, FormControl, Text } from '@primer/react';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import styles from './AssigneePicker.module.css';

export default function AssigneePicker({
  status = 'ready',
  members = [],
  value = [],
  onChange,
  currentUserId,
  error,
  onRetry,
  validationError,
}) {
  const selectedIds = new Set(value);

  function handleToggle(userId) {
    if (!onChange) return;
    if (selectedIds.has(userId)) {
      onChange(value.filter((id) => id !== userId));
    } else {
      onChange([...value, userId]);
    }
  }

  return (
    <CheckboxGroup>
      <CheckboxGroup.Label>Responsáveis (opcional)</CheckboxGroup.Label>

      {status === 'loading' ? (
        <div className={styles.loading}>
          <LoadingState label="Carregando membros…" />
        </div>
      ) : status === 'error' ? (
        <ErrorState
          error={error}
          onRetry={onRetry}
          retryLabel="Tentar de novo"
          className={styles.error}
        />
      ) : members.length === 0 ? (
        <Text as="p" size="small" className={styles.empty}>
          Nenhum membro encontrado neste grupo.
        </Text>
      ) : (
        <div className={styles.optionsGrid}>
          {members.map((member) => {
            const isCurrentUser = member.userId === currentUserId;
            const label = isCurrentUser ? `${member.name} (você)` : member.name;

            return (
              <FormControl key={member.userId} className={styles.option}>
                <Checkbox
                  value={member.userId}
                  checked={selectedIds.has(member.userId)}
                  onChange={() => handleToggle(member.userId)}
                />
                <FormControl.Label>{label}</FormControl.Label>
                <FormControl.Caption>@{member.username}</FormControl.Caption>
              </FormControl>
            );
          })}
        </div>
      )}

      {validationError ? (
        <CheckboxGroup.Validation variant="error">{validationError}</CheckboxGroup.Validation>
      ) : null}
    </CheckboxGroup>
  );
}
