'use client';

import { PencilIcon, TrashIcon } from '@primer/octicons-react';
import { Button, ConfirmationDialog, LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canGoBackTo } from '@/lib/navigation';
import type { ApiErrorBody, Task } from '@/types/api';
import styles from './TaskManageActions.module.css';

type Props = {
  groupId: string;
  task: Task;
  onError?: (error: ApiErrorBody) => void;
  onClearError?: () => void;
  onPendingChange?: (pending: boolean) => void;
};

export default function TaskManageActions({
  groupId,
  task,
  onError,
  onClearError,
  onPendingChange,
}: Props) {
  const router = useRouter();
  const { reload: reloadUser } = useUser();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  function updatePending(value: boolean) {
    pendingRef.current = value;
    setPending(value);
    onPendingChange?.(value);
  }

  function handleOpenConfirm() {
    if (pendingRef.current) return;
    setConfirmOpen(true);
  }

  // Volta para a lista preservando os filtros quando ela é a tela anterior; senão, abre `/`
  // sem empilhar a tarefa apagada no histórico.
  function goToList() {
    if (canGoBackTo('/')) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  async function handleDialogClose(gesture: 'confirm' | 'cancel' | 'close-button' | 'escape') {
    setConfirmOpen(false);
    // O dialog é desmontado: devolve o foco ao botão "Apagar" (em loading, se confirmou).
    requestAnimationFrame(() => deleteButtonRef.current?.focus());

    if (gesture !== 'confirm' || pendingRef.current) return;

    updatePending(true);
    onClearError?.();

    const result = await apiFetch(`/groups/${groupId}/tasks/${encodeURIComponent(task.id)}`, {
      method: 'DELETE',
    });

    if (result.ok) {
      goToList();
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    // 404: a tarefa já foi apagada (o resultado é o mesmo) ou a pessoa saiu do grupo. Atualiza
    // o usuário e vai para a lista; sem grupo, `/` mostra a tela de boas-vindas.
    if (result.status === 404) {
      await reloadUser();
      goToList();
      return;
    }

    updatePending(false);

    if (result.status === 403) reloadUser();

    onError?.(result.error);
  }

  return (
    <>
      <div className={styles.actions}>
        {pending ? (
          <Button
            type="button"
            size="large"
            block
            leadingVisual={PencilIcon}
            disabled
            className={styles.button}
          >
            Editar
          </Button>
        ) : (
          <LinkButton
            as={NextLink}
            href={`/tasks/${encodeURIComponent(task.id)}/edit`}
            size="large"
            block
            leadingVisual={PencilIcon}
            className={styles.button}
          >
            Editar
          </LinkButton>
        )}

        <Button
          ref={deleteButtonRef}
          type="button"
          variant="danger"
          size="large"
          block
          leadingVisual={TrashIcon}
          loading={pending}
          loadingAnnouncement="Apagando tarefa"
          onClick={handleOpenConfirm}
          className={styles.button}
        >
          Apagar
        </Button>
      </div>

      {confirmOpen ? (
        <ConfirmationDialog
          title="Apagar tarefa?"
          onClose={handleDialogClose}
          confirmButtonContent="Apagar"
          confirmButtonType="danger"
          cancelButtonContent="Cancelar"
        >
          <p className={styles.dialogBody}>
            “{task.title}” será apagada para todo o grupo. Não dá para desfazer.
          </p>
        </ConfirmationDialog>
      ) : null}
    </>
  );
}
