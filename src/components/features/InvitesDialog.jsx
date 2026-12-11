'use client';

import { BellSlashIcon, XIcon } from '@primer/octicons-react';
import { Button, Dialog, IconButton, Stack, Text } from '@primer/react';
import { useRef, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import StatusBanner from '@/components/ui/StatusBanner';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/tasks';
import styles from './InvitesDialog.module.css';

// O botão de fechar padrão do Primer tem o rótulo em inglês; este usa pt-BR.
function Header({ dialogLabelId, title, onClose }) {
  return (
    <Dialog.Header>
      <div className={styles.header}>
        <Dialog.Title id={dialogLabelId}>{title}</Dialog.Title>
        <IconButton
          type="button"
          icon={XIcon}
          variant="invisible"
          size="large"
          aria-label="Fechar"
          onClick={() => onClose('close-button')}
          className={styles.close}
        />
      </div>
    </Dialog.Header>
  );
}

/**
 * Modal de notificações (só convites para entrar em grupo), por cima da tela Tarefas.
 * Centralizado em qualquer tela (o Primer já deixa margem dos lados no celular).
 * `invites` vem de `useUserInvites()` (o sino usa a mesma lista para o contador).
 */
export default function InvitesDialog({ invites, returnFocusRef, onClose }) {
  const { user, reload: reloadUser } = useUser();
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [apiError, setApiError] = useState(null);
  const busyRef = useRef(false);
  const bannerRef = useRef(null);

  const currentGroupName = user?.membership?.groupName;

  async function respond(invite, status) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(invite.id);
    setApiError(null);

    const result = await apiFetch(`/invites/${encodeURIComponent(invite.id)}`, {
      method: 'PATCH',
      body: { status },
    });
    busyRef.current = false;
    setBusyId(null);
    setConfirmId(null);

    if (result.ok) {
      invites.reload();
      if (status === 'ACCEPTED') {
        // Atualiza o `membership` antes de fechar: a tela Tarefas já mostra o novo grupo.
        await reloadUser();
        onClose();
      }
      return;
    }

    if (result.status === 401) {
      onClose();
      return;
    }

    // 404/409: o convite pode já ter sido respondido, cancelado ou apagado; relê a lista.
    if (result.status === 404 || result.status === 409) invites.reload();
    setApiError(result.error);
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  function handleAccept(invite) {
    if (currentGroupName && invite.groupName !== currentGroupName) {
      setConfirmId(invite.id);
      setApiError(null);
      return;
    }
    respond(invite, 'ACCEPTED');
  }

  return (
    <Dialog
      title="Notificações"
      subtitle="Convites para entrar em grupos"
      onClose={onClose}
      renderHeader={Header}
      returnFocusRef={returnFocusRef}
      position="center"
      width="large"
      renderFooter={() => null}
    >
      <div className={styles.body}>
        {apiError ? (
          <StatusBanner ref={bannerRef} variant="critical" title={apiError.message}>
            {apiError.action}
          </StatusBanner>
        ) : null}

        {invites.status === 'loading' ? (
          <LoadingState label="Carregando convites…" />
        ) : invites.status === 'error' ? (
          <ErrorState error={invites.error} onRetry={invites.reload} />
        ) : invites.invites.length === 0 ? (
          <EmptyState
            icon={BellSlashIcon}
            title="Nenhum convite"
            description="Quando alguém convidar você para um grupo, o convite aparece aqui."
          />
        ) : (
          <ul className={styles.list}>
            {invites.invites.map((invite) => {
              const busy = busyId === invite.id;
              const confirming = confirmId === invite.id;
              return (
                <li key={invite.id} className={styles.item}>
                  <span className={styles.info}>
                    <span className={styles.group}>{invite.groupName}</span>
                    <span className={styles.meta}>
                      {invite.invitedBy
                        ? `Convidado por ${invite.invitedBy.name} (@${invite.invitedBy.username})`
                        : 'Convidado'}
                    </span>
                    <span className={styles.meta}>{formatDateTime(invite.createdAt)}</span>
                  </span>

                  {confirming ? (
                    <Stack gap="condensed" role="group" aria-label="Confirmar entrada no grupo">
                      <Text as="p" className={styles.warning}>
                        Você vai sair de “{currentGroupName}” para entrar neste grupo.
                      </Text>
                      <div className={styles.actions}>
                        <Button
                          type="button"
                          variant="primary"
                          size="large"
                          loading={busy}
                          loadingAnnouncement="Aceitando convite"
                          onClick={() => respond(invite, 'ACCEPTED')}
                          className={styles.button}
                        >
                          Sair e entrar
                        </Button>
                        <Button
                          type="button"
                          size="large"
                          disabled={busy}
                          onClick={() => setConfirmId(null)}
                          className={styles.button}
                        >
                          Voltar
                        </Button>
                      </div>
                    </Stack>
                  ) : (
                    <div className={styles.actions}>
                      <Button
                        type="button"
                        variant="primary"
                        size="large"
                        loading={busy}
                        loadingAnnouncement="Aceitando convite"
                        disabled={busyId !== null && !busy}
                        aria-label={`Aceitar convite do grupo ${invite.groupName}`}
                        onClick={() => handleAccept(invite)}
                        className={styles.button}
                      >
                        Aceitar
                      </Button>
                      <Button
                        type="button"
                        size="large"
                        disabled={busyId !== null}
                        aria-label={`Recusar convite do grupo ${invite.groupName}`}
                        onClick={() => respond(invite, 'DECLINED')}
                        className={styles.button}
                      >
                        Recusar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
