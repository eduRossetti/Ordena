'use client';

import {
  KebabHorizontalIcon,
  KeyIcon,
  PersonIcon,
  ShieldIcon,
  TrashIcon,
} from '@primer/octicons-react';
import { ActionList, ActionMenu, ConfirmationDialog, IconButton } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { canChangeMemberRole, canRemoveMember, canTransferOwnership } from '@/lib/groups';
import styles from './MemberActions.module.css';

/**
 * Menu de gestão de um membro: promover/rebaixar e transferir a posse (só o dono) e remover (dono
 * e administradores, conforme o cargo do alvo). Os botões só aparecem conforme os cargos; quem decide é a API.
 */
export default function MemberActions({
  groupId,
  member,
  actorRole,
  onChanged,
  onError,
  onClearError,
  onForbidden,
  onOwnershipTransferred,
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const menuButtonRef = useRef(null);

  const canRemove = canRemoveMember(actorRole, member.role);
  const canChangeRole = canChangeMemberRole(actorRole, member.role);
  const canTransfer = canTransferOwnership(actorRole, member.role);
  if (!canRemove && !canChangeRole && !canTransfer) return null;

  const path = `/groups/${groupId}/members/${encodeURIComponent(member.userId)}`;
  const nextRole = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';

  async function run(request, onDone = onChanged) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    onClearError?.();

    const result = await request();

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setPending(false);

    // 404: a pessoa já saiu ou foi removida; a lista só precisa atualizar.
    if (result.ok || result.status === 404) {
      onDone?.();
      return;
    }
    // 403: o cargo de quem age ou do alvo mudou; atualiza a tela para refletir o estado real.
    if (result.status === 403) onForbidden?.();
    onError?.(result.error);
  }

  function handleChangeRole() {
    run(() => apiFetch(path, { method: 'PATCH', body: { role: nextRole } }));
  }

  function handleRemoveClose(gesture) {
    setConfirmOpen(false);
    if (gesture !== 'confirm') {
      // O dialog é desmontado ao cancelar: devolve o foco ao botão do menu.
      requestAnimationFrame(() => menuButtonRef.current?.focus());
      return;
    }
    run(() => apiFetch(path, { method: 'DELETE' }));
  }

  function handleTransferClose(gesture) {
    setTransferOpen(false);
    if (gesture !== 'confirm') {
      requestAnimationFrame(() => menuButtonRef.current?.focus());
      return;
    }
    run(
      () =>
        apiFetch(`/groups/${groupId}/ownership`, {
          method: 'PUT',
          body: { userId: member.userId },
        }),
      onOwnershipTransferred,
    );
  }

  return (
    <>
      <ActionMenu>
        <ActionMenu.Anchor>
          <IconButton
            ref={menuButtonRef}
            type="button"
            icon={KebabHorizontalIcon}
            variant="invisible"
            size="large"
            aria-label={`Gerenciar ${member.name}`}
            disabled={pending}
            className={styles.button}
          />
        </ActionMenu.Anchor>
        <ActionMenu.Overlay width="medium">
          <ActionList>
            {canChangeRole ? (
              <ActionList.Item onSelect={handleChangeRole}>
                <ActionList.LeadingVisual>
                  {member.role === 'ADMIN' ? <PersonIcon /> : <ShieldIcon />}
                </ActionList.LeadingVisual>
                {member.role === 'ADMIN' ? 'Tornar membro' : 'Tornar administrador'}
              </ActionList.Item>
            ) : null}
            {canTransfer ? (
              <ActionList.Item onSelect={() => setTransferOpen(true)}>
                <ActionList.LeadingVisual>
                  <KeyIcon />
                </ActionList.LeadingVisual>
                Transferir posse
              </ActionList.Item>
            ) : null}
            {canRemove ? (
              <ActionList.Item variant="danger" onSelect={() => setConfirmOpen(true)}>
                <ActionList.LeadingVisual>
                  <TrashIcon />
                </ActionList.LeadingVisual>
                Remover do grupo
              </ActionList.Item>
            ) : null}
          </ActionList>
        </ActionMenu.Overlay>
      </ActionMenu>

      {transferOpen ? (
        <ConfirmationDialog
          title="Transferir a posse?"
          onClose={handleTransferClose}
          confirmButtonContent="Transferir"
          confirmButtonType="danger"
          cancelButtonContent="Cancelar"
        >
          <p className={styles.dialogBody}>
            {member.name} (@{member.username}) vira dono do grupo e você passa a ser administrador.
            Só o novo dono pode desfazer isso.
          </p>
        </ConfirmationDialog>
      ) : null}

      {confirmOpen ? (
        <ConfirmationDialog
          title="Remover do grupo?"
          onClose={handleRemoveClose}
          confirmButtonContent="Remover"
          confirmButtonType="danger"
          cancelButtonContent="Cancelar"
        >
          <p className={styles.dialogBody}>
            {member.name} (@{member.username}) sairá do grupo e deixará de ser responsável pelas
            tarefas dele.
          </p>
        </ConfirmationDialog>
      ) : null}
    </>
  );
}
