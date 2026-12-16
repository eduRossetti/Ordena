'use client';

import { XIcon } from '@primer/octicons-react';
import { Button, ConfirmationDialog, Heading, Text } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import StatusBanner from '@/components/ui/StatusBanner';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/tasks';
import styles from './GroupInvites.module.css';

function isGroupGone(result) {
  return result.status === 404 && result.error?.message === 'Grupo não encontrado.';
}

/**
 * Convites pendentes do grupo, com cancelamento. Só para OWNER e ADMIN; some quando não há nenhum.
 * `pendingInvites` é o retorno de `usePendingInvites` (o botão de convidar fica na lista de membros).
 */
export default function GroupInvites({ groupId, pendingInvites }) {
  const router = useRouter();
  const titleId = useId();
  const { invites, status, error, reload } = pendingInvites;
  const { reload: reloadUser } = useUser();

  const [apiError, setApiError] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [cancelingId, setCancelingId] = useState(null);
  const pendingRef = useRef(false);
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

  async function handleCancelClose(gesture) {
    const invite = toCancel;
    setToCancel(null);
    // O dialog é desmontado: devolve o foco ao botão que o abriu.
    requestAnimationFrame(() => cancelButtonRefs.current[invite?.id]?.focus());

    if (gesture !== 'confirm' || !invite || pendingRef.current) return;

    pendingRef.current = true;
    setCancelingId(invite.id);
    setApiError(null);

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

  if (status === 'loading' || (status === 'ready' && invites.length === 0)) return null;

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      {apiError ? (
        <StatusBanner ref={bannerRef} variant="critical" title={apiError.message}>
          {apiError.action}
        </StatusBanner>
      ) : null}

      {status === 'error' ? (
        <>
          <Heading as="h2" variant="small" id={titleId}>
            Convites pendentes
          </Heading>
          <ErrorState error={error} onRetry={reload} />
        </>
      ) : status === 'ready' && invites.length > 0 ? (
        <>
          <Heading as="h2" variant="small" id={titleId}>
            Convites pendentes ({invites.length})
          </Heading>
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
                  disabled={cancelingId !== null && cancelingId !== invite.id}
                  aria-label={`Cancelar convite de @${invite.invitedUser.username}`}
                  onClick={() => !pendingRef.current && setToCancel(invite)}
                  className={styles.cancel}
                >
                  Cancelar
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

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
