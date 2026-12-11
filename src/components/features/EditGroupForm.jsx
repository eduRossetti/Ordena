'use client';

import { Button, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import FormField from '@/components/ui/FormField';
import LoadingState from '@/components/ui/LoadingState';
import StatusBanner from '@/components/ui/StatusBanner';
import TextareaField from '@/components/ui/TextareaField';
import { useGroup } from '@/hooks/useGroup';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canGoBackTo } from '@/lib/navigation';
import { GROUP_DESCRIPTION_MAX_LENGTH, validateCreateGroup } from '@/lib/validation/group';
import styles from './CreateGroupForm.module.css';

const FIELDS = ['name', 'description'];

// Carrega o grupo e só monta o formulário com os valores já preenchidos.
export default function EditGroupForm({ groupId }) {
  const group = useGroup(groupId);
  const { reload: reloadUser } = useUser();
  const isNotFound = group.status === 'error' && group.error?.statusCode === 404;

  useEffect(() => {
    if (isNotFound) reloadUser();
  }, [isNotFound, reloadUser]);

  if (group.status === 'loading') return <LoadingState label="Carregando grupo…" />;
  if (group.status === 'error') return <ErrorState error={group.error} onRetry={group.reload} />;

  return <Form groupId={groupId} initial={group.group} />;
}

function Form({ groupId, initial }) {
  const router = useRouter();
  const { reload: reloadUser } = useUser();
  const [values, setValues] = useState({
    name: initial.name ?? '',
    description: initial.description ?? '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const formRef = useRef(null);
  const alertRef = useRef(null);

  function focusField(name) {
    formRef.current?.elements.namedItem(name)?.focus();
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  function goBack() {
    if (canGoBackTo('/group')) router.back();
    else router.replace('/group');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRef.current) return;

    // Mesma validação de criar grupo (nome obrigatório, até 50; descrição até 500).
    const { data, fieldErrors: errors } = validateCreateGroup(values);
    setFieldErrors(errors);
    setApiError(null);

    const firstInvalid = FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    pendingRef.current = true;
    setPending(true);
    const result = await apiFetch(`/groups/${groupId}`, { method: 'PATCH', body: data });

    if (result.ok) {
      // O nome pode aparecer em outras telas (Perfil, convites): atualiza o `membership`.
      const reloaded = await reloadUser();
      if (!reloaded || reloaded.status === 401) return;
      goBack();
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    // 403/404: o cargo mudou ou a pessoa saiu do grupo; atualiza para refletir o estado real.
    if (result.status === 403 || result.status === 404) reloadUser();

    pendingRef.current = false;
    setPending(false);
    setApiError(result.error);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  function fieldProps(name) {
    return { name, value: values[name], onChange: handleChange, error: fieldErrors[name] };
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <Stack gap="normal">
        {apiError ? (
          <StatusBanner ref={alertRef} variant="critical" title={apiError.message}>
            {apiError.action}
          </StatusBanner>
        ) : null}

        <FormField
          label="Nome do grupo"
          hint="Até 50 caracteres."
          autoCapitalize="sentences"
          {...fieldProps('name')}
        />

        <TextareaField
          label="Descrição (opcional)"
          rows={4}
          maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
          {...fieldProps('description')}
        />

        <Stack gap="condensed" className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            size="large"
            block
            loading={pending}
            loadingAnnouncement="Salvando grupo"
            className={styles.actionButton}
          >
            Salvar
          </Button>
          <Button
            type="button"
            variant="invisible"
            size="large"
            block
            disabled={pending}
            onClick={goBack}
            className={styles.actionButton}
          >
            Cancelar
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}
