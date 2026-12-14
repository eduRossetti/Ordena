'use client';

import { PersonAddIcon, XIcon } from '@primer/octicons-react';
import { Button, ConfirmationDialog, Heading, Stack, Text } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import FormField from '@/components/ui/FormField';
import LoadingState from '@/components/ui/LoadingState';
import StatusBanner from '@/components/ui/StatusBanner';
import { usePendingInvites } from '@/hooks/usePendingInvites';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/tasks';
import { validateInvite } from '@/lib/validation/invite';
import styles from './GroupInvites.module.css';

function isGroupGone(result) {
  return result.status === 404 && result.error?.message === 'Grupo não encontrado.';
}

/** Convidar por username e acompanhar/cancelar convites pendentes. Só para OWNER e ADMIN. */
export default function GroupInvites({ groupId }) {
  const router = useRouter();
  const titleId = useId();
  const { invites, status, error, reload } = usePendingInvites(groupId);
  const { reload: reloadUser } = useUser();

  const [username, setUsername] = useState('');
  const [fieldError, setFieldError] = useState();
  const [apiError, setApiError] = useState(null);
  const [sent, setSent] = useState(null);
  const [pending, setPending] = useState(false);
  const [toCancel, setToCancel] = useState(null);
  const [cancelingId, setCancelingId] = useState(null);
  const pendingRef = useRef(false);
  const inputRef = useRef(null);
  const bannerRef = useRef(null);
  const cancelButtonRefs = useRef({});

  // Se o cargo ou o grupo mudaram antes de carregar os convites, sincroniza o contexto.
  const shouldReloadUser =
    status === 'error' && (error?.statusCode === 403 || error?.statusCode === 404);

  useEffect(() => {
    if (shouldReloadUser) reloadUser();
  }, [shouldReloadUser, reloadUser]);

  function showBanner(nextError) {
    setApiError(nextError);
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  // 403 ou 404 de grupo indicam que o cargo ou a participação no grupo mudaram.
  function handleFailure(result) {
    if (result.status === 403 || isGroupGone(result)) reloadUser();
    showBanner(result.error);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRef.current) return;

    const { data, fieldErrors } = validateInvite({ username });
    setFieldError(fieldErrors.username);
    setApiError(null);
    setSent(null);
    if (fieldErrors.username) {
      inputRef.current?.focus();
      return;
    }

    pendingRef.current = true;
    setPending(true);
    const result = await apiFetch(`/groups/${groupId}/invites`, { method: 'POST', body: data });

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setPending(false);

    if (result.ok) {
      setUsername('');
      setSent(data.username);
      reload();
      return;
    }

    handleFailure(result);
  }

  async function handleCancelClose(gesture) {
    const invite = toCancel;
    setToCancel(null);
    // O dialog é desmontado: devolve o foco ao botão que o abriu.
    requestAnimationFrame(() => cancelButtonRefs.current[invite?.id]?.focus());

    if (gesture !== 'confirm' || !invite || pendingRef.current) return;

    pendingRef.current = true;
    setCancelingId(invite.id);
    setApiError(null);
    setSent(null);

    const result = await apiFetch(`/groups/${groupId}/invites/${encodeURIComponent(invite.id)}`, {
      method: 'DELETE',
    });

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setCancelingId(null);

    if (result.ok) {
      reload();
      return;
    }

    if (isGroupGone(result)) {
      handleFailure(result);
      return;
    }

    // 404 (convite inexistente) ou 409 (já respondido/cancelado): a lista só precisa atualizar.
    if (result.status === 404 || result.status === 409) {
      reload();
      return;
    }

    handleFailure(result);
  }

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <Heading as="h2" variant="small" id={titleId}>
        Convidar pessoas
      </Heading>

      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="normal">
          {apiError ? (
            <StatusBanner ref={bannerRef} variant="critical" title={apiError.message}>
              {apiError.action}
            </StatusBanner>
          ) : sent ? (
            <StatusBanner variant="success" title={`Convite enviado para @${sent}.`}>
              Ele aparece nos convites pendentes até ser respondido.
            </StatusBanner>
          ) : null}

          <div className={styles.formRow}>
            <div className={styles.fieldWrap}>
              <FormField
                ref={inputRef}
                label="Username"
                name="username"
                value={username}
                error={fieldError}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setFieldError(undefined);
                }}
                leadingVisual="@"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="large"
              leadingVisual={PersonAddIcon}
              loading={pending}
              loadingAnnouncement="Enviando convite"
              disabled={cancelingId !== null}
              className={styles.button}
            >
              Convidar
            </Button>
          </div>
        </Stack>
      </form>

      <Heading as="h3" variant="small" className={styles.subheading}>
        Convites pendentes{status === 'ready' ? ` (${invites.length})` : ''}
      </Heading>

      {status === 'loading' ? (
        <LoadingState label="Carregando convites…" />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : invites.length === 0 ? (
        <EmptyState title="Nenhum convite pendente" description="Convide alguém pelo username." />
      ) : (
        <ul className={styles.list}>
          {invites.map((invite) => (
            <li key={invite.id} className={styles.item}>
              <span className={styles.info}>
                <span className={styles.name}>{invite.invitedUser.name}</span>
                <span className={styles.meta}>@{invite.invitedUser.username}</span>
                <span className={styles.meta}>
                  {invite.invitedBy ? `Convidado por ${invite.invitedBy.name}` : 'Convidado'} em{' '}
                  {formatDateTime(invite.createdAt)}
                </span>
              </span>
              <Button
                ref={(node) => {
                  if (node) {
                    cancelButtonRefs.current[invite.id] = node;
                  } else {
                    delete cancelButtonRefs.current[invite.id];
                  }
                }}
                type="button"
                variant="danger"
                leadingVisual={XIcon}
                loading={cancelingId === invite.id}
                loadingAnnouncement="Cancelando convite"
                disabled={pending || (cancelingId !== null && cancelingId !== invite.id)}
                aria-label={`Cancelar convite de @${invite.invitedUser.username}`}
                onClick={() => !pendingRef.current && setToCancel(invite)}
                className={styles.cancel}
              >
                Cancelar
              </Button>
            </li>
          ))}
        </ul>
      )}

      {toCancel ? (
        <ConfirmationDialog
          title="Cancelar convite?"
          onClose={handleCancelClose}
          confirmButtonContent="Cancelar convite"
          confirmButtonType="danger"
          cancelButtonContent="Voltar"
        >
          <Text as="p" className={styles.dialogBody}>
            O convite para @{toCancel.invitedUser.username} será cancelado. Você pode convidar de
            novo depois.
          </Text>
        </ConfirmationDialog>
      ) : null}
    </section>
  );
}
