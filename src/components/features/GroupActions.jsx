'use client';

import { GearIcon, PencilIcon, SignOutIcon, TrashIcon } from '@primer/octicons-react';
import { ActionList, ActionMenu, ConfirmationDialog, IconButton } from '@primer/react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canDeleteGroup, canEditGroup } from '@/lib/groups';
import styles from './GroupActions.module.css';

/**
 * Engrenagem do cabeçalho com o ciclo de vida do grupo: editar (dono/administrador), sair (todos) e
 * apagar (só o dono). Depois de sair ou apagar, o `membership` vira `null` e a pessoa volta às
 * boas-vindas. Falhas da API vão para `onError` (a tela mostra o aviso).
 */
export default function GroupActions({ groupId, role, memberCount, onError, onClearError }) {
  const router = useRouter();
  const { user, reload: reloadUser } = useUser();
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState(null);
  const pendingRef = useRef(false);
  const menuButtonRef = useRef(null);

  // Dono sozinho: sair apaga o grupo (a API faz isso). Dono com outras pessoas: a API devolve 409.
  const ownerAlone = role === 'OWNER' && memberCount <= 1;

  async function run(kind, request) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(kind);
    onClearError?.();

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
    onError?.(result.error);
  }

  function handleClose(kind, gesture) {
    setDialog(null);
    // O dialog é desmontado: devolve o foco ao botão da engrenagem.
    requestAnimationFrame(() => menuButtonRef.current?.focus());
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
    <>
      <ActionMenu>
        <ActionMenu.Anchor>
          <IconButton
            ref={menuButtonRef}
            type="button"
            icon={GearIcon}
            variant="invisible"
            size="large"
            aria-label="Gerenciar grupo"
            disabled={pending !== null}
            tooltipDirection="sw"
            className={styles.button}
          />
        </ActionMenu.Anchor>
        <ActionMenu.Overlay width="medium" align="end">
          <ActionList>
            {canEditGroup(role) ? (
              <ActionList.LinkItem as={NextLink} href="/group/edit">
                <ActionList.LeadingVisual>
                  <PencilIcon />
                </ActionList.LeadingVisual>
                Editar grupo
              </ActionList.LinkItem>
            ) : null}
            <ActionList.Item onSelect={() => setDialog('leave')}>
              <ActionList.LeadingVisual>
                <SignOutIcon />
              </ActionList.LeadingVisual>
              Sair do grupo
            </ActionList.Item>
            {canDeleteGroup(role) ? (
              <ActionList.Item variant="danger" onSelect={() => setDialog('delete')}>
                <ActionList.LeadingVisual>
                  <TrashIcon />
                </ActionList.LeadingVisual>
                Apagar grupo
              </ActionList.Item>
            ) : null}
          </ActionList>
        </ActionMenu.Overlay>
      </ActionMenu>

      {dialog === 'leave' ? (
        <ConfirmationDialog
          title={ownerAlone ? 'Sair e apagar o grupo?' : 'Sair do grupo?'}
          onClose={(gesture) => handleClose('leave', gesture)}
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
          onClose={(gesture) => handleClose('delete', gesture)}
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
    </>
  );
}
