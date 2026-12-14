'use client';

import { Button, Stack } from '@primer/react';
import { useEffect, useRef, useState } from 'react';
import PasswordField from '@/components/ui/PasswordField';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import { validateChangePassword } from '@/lib/validation/user';
import styles from './ChangePasswordForm.module.css';

const FIELDS = ['currentPassword', 'newPassword', 'confirmPassword'];
const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function ChangePasswordForm({ onSessionExpired, onPendingChange }) {
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const formRef = useRef(null);
  const bannerRef = useRef(null);

  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  function focusField(name) {
    formRef.current?.elements.namedItem(name)?.focus();
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRef.current) return;

    const { data, fieldErrors: errors } = validateChangePassword(values);
    setFieldErrors(errors);
    setApiError(null);
    setSuccess(false);

    const firstInvalid = FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    pendingRef.current = true;
    setPending(true);
    const result = await apiFetch('/user/password', { method: 'PATCH', body: data });

    if (result.ok) {
      pendingRef.current = false;
      setPending(false);
      setValues(EMPTY);
      setSuccess(true);
      requestAnimationFrame(() => bannerRef.current?.focus());
      return;
    }

    // 401 que persistiu após a renovação: a sessão acabou.
    if (result.status === 401) {
      pendingRef.current = false;
      setPending(false);
      onSessionExpired?.();
      return;
    }

    pendingRef.current = false;
    setPending(false);
    setApiError(result.error);
    if (result.error.name === 'ValidationError') {
      setValues((current) => ({ ...current, currentPassword: '' }));
    }
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  function fieldProps(name) {
    return { name, value: values[name], onChange: handleChange, error: fieldErrors[name] };
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-label="Trocar senha">
      <Stack gap="normal">
        {apiError ? (
          <StatusBanner ref={bannerRef} variant="critical" title={apiError.message}>
            {apiError.action}
          </StatusBanner>
        ) : success ? (
          <StatusBanner ref={bannerRef} variant="success" title="Senha alterada.">
            As outras sessões foram encerradas.
          </StatusBanner>
        ) : null}

        <PasswordField
          label="Senha atual"
          autoComplete="current-password"
          {...fieldProps('currentPassword')}
        />
        <PasswordField
          label="Nova senha"
          hint="De 8 a 72 caracteres."
          autoComplete="new-password"
          {...fieldProps('newPassword')}
        />
        <PasswordField
          label="Confirmar nova senha"
          autoComplete="new-password"
          {...fieldProps('confirmPassword')}
        />

        <Button
          type="submit"
          variant="primary"
          size="large"
          block
          loading={pending}
          loadingAnnouncement="Salvando"
          className={styles.submit}
        >
          Trocar senha
        </Button>
      </Stack>
    </form>
  );
}
