'use client';

import { PencilIcon, SignOutIcon, TrashIcon } from '@primer/octicons-react';
import { Button, ConfirmationDialog, Heading, LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import StatusBanner from '@/components/ui/StatusBanner';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canDeleteGroup, canEditGroup } from '@/lib/groups';
import styles from './GroupActions.module.css';

/**
 * Ciclo de vida do grupo: editar (dono/administrador), sair (todos) e apagar (só o dono).
 * Depois de sair ou apagar, o `membership` vira `null` e a pessoa volta às boas-vindas.
 */
export default function GroupActions({ groupId, role, memberCount }) {
  const router = useRouter();
  const titleId = useId();
  const { user, reload: reloadUser } = useUser();
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const pendingRef = useRef(false);
  const bannerRef = useRef(null);
  const leaveRef = useRef(null);
  const deleteRef = useRef(null);

  // Dono sozinho: sair apaga o grupo (a API faz isso). Dono com outras pessoas: a API devolve 409.
  const ownerAlone = role === 'OWNER' && memberCount <= 1;

  async function run(kind, request) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(kind);
    setError(null);

    const result = await request();

    if (result.ok || result.status === 404) {
      // 404: o grupo sumiu ou a pessoa já saiu; o resultado é o mesmo. Atualiza e volta.
      const reloaded = await reloadUser();
      if (!reloaded || reloaded.status === 401) return;
      router.replace('/');
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setPending(null);
    if (result.status === 403) reloadUser();
    setError(result.error);
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  function handleClose(kind, ref, gesture) {
    setDialog(null);
    // O dialog é desmontado: devolve o foco ao botão que o abriu.
    requestAnimationFrame(() => ref.current?.focus());
    if (gesture !== 'confirm') return;

    if (kind === 'leave') {
      return run(kind, () =>
        apiFetch(`/groups/${groupId}/members/${encodeURIComponent(user.id)}`, {
          method: 'DELETE',
        }),
      );
    }
    return run(kind, () => apiFetch(`/groups/${groupId}`, { method: 'DELETE' }));
  }

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <Heading as="h2" variant="small" id={titleId}>
        Gerenciar grupo
      </Heading>

      {error ? (
        <StatusBanner ref={bannerRef} variant="critical" title={error.message}>
          {error.action}
        </StatusBanner>
      ) : null}

      <div className={styles.actions}>
        {canEditGroup(role) ? (
          <LinkButton
            as={NextLink}
            href="/group/edit"
            size="large"
            block
            leadingVisual={PencilIcon}
            className={styles.button}
          >
            Editar grupo
          </LinkButton>
        ) : null}

        <Button
          ref={leaveRef}
          type="button"
          size="large"
          block
          leadingVisual={SignOutIcon}
          loading={pending === 'leave'}
          loadingAnnouncement="Saindo do grupo"
          disabled={pending !== null && pending !== 'leave'}
          onClick={() => !pendingRef.current && setDialog('leave')}
          className={styles.button}
        >
          Sair do grupo
        </Button>

        {canDeleteGroup(role) ? (
          <Button
            ref={deleteRef}
            type="button"
            variant="danger"
            size="large"
            block
            leadingVisual={TrashIcon}
            loading={pending === 'delete'}
            loadingAnnouncement="Apagando grupo"
            disabled={pending !== null && pending !== 'delete'}
            onClick={() => !pendingRef.current && setDialog('delete')}
            className={styles.button}
          >
            Apagar grupo
          </Button>
        ) : null}
      </div>

      {dialog === 'leave' ? (
        <ConfirmationDialog
          title={ownerAlone ? 'Sair e apagar o grupo?' : 'Sair do grupo?'}
          onClose={(gesture) => handleClose('leave', leaveRef, gesture)}
          confirmButtonContent={ownerAlone ? 'Sair e apagar' : 'Sair'}
          confirmButtonType="danger"
          cancelButtonContent="Cancelar"
        >
          <p className={styles.dialogBody}>
            {ownerAlone
              ? 'Você é a única pessoa do grupo. Sair apaga o grupo, as tarefas e os convites. Não dá para desfazer.'
              : 'Você deixa de ver as tarefas do grupo e de ser responsável por elas. Para voltar, alguém precisa convidar você de novo.'}
          </p>
        </ConfirmationDialog>
      ) : null}

      {dialog === 'delete' ? (
        <ConfirmationDialog
          title="Apagar o grupo?"
          onClose={(gesture) => handleClose('delete', deleteRef, gesture)}
          confirmButtonContent="Apagar grupo"
          confirmButtonType="danger"
          cancelButtonContent="Cancelar"
        >
          <p className={styles.dialogBody}>
            O grupo, todas as tarefas e os convites serão apagados, e todos os membros ficarão sem
            grupo. Não dá para desfazer.
          </p>
        </ConfirmationDialog>
      ) : null}
    </section>
  );
}
