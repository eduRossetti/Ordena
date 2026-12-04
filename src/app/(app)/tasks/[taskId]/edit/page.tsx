'use client';

import { ArrowLeftIcon } from '@primer/octicons-react';
import { IconButton, LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import TaskForm from '@/components/features/TaskForm';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useTask } from '@/hooks/useTask';
import { useUser } from '@/hooks/useUser';
import { canGoBackInApp } from '@/lib/navigation';
import { canManageTask } from '@/lib/tasks';
import type { CurrentUser } from '@/types/api';
import layoutStyles from '../../../layout.module.css';
import styles from './page.module.css';

type EditTaskContentProps = {
  groupId: string;
  taskId: string;
  user: CurrentUser;
};

function EditTaskContent({ groupId, taskId, user }: EditTaskContentProps) {
  const { status, task, error, reload } = useTask(groupId, taskId);
  const { reload: reloadUser } = useUser();
  const [authorizedTaskId, setAuthorizedTaskId] = useState<string | null>(null);
  const isNotFound = status === 'error' && error?.statusCode === 404;

  // O 404 também vem de "Grupo não encontrado" (a pessoa saiu ou foi removida do grupo):
  // atualiza o usuário para a tela refletir o `membership` real em vez de repetir o erro.
  useEffect(() => {
    if (isNotFound) reloadUser();
  }, [isNotFound, reloadUser]);

  if (isNotFound) {
    return (
      <ErrorState error={error}>
        <LinkButton as={NextLink} href="/" size="large" className={styles.actionLink}>
          Voltar para a lista
        </LinkButton>
      </ErrorState>
    );
  }

  if (status === 'loading') {
    return <LoadingState label="Carregando tarefa…" />;
  }

  if (status === 'error') {
    return <ErrorState error={error} onRetry={reload} />;
  }

  const canEditNow = canManageTask(task, user);
  if (canEditNow && authorizedTaskId !== task.id) {
    setAuthorizedTaskId(task.id);
  }

  // Depois que o formulário abriu, não desmonta quando `reloadUser()` atualiza o papel
  // após um 403 ao salvar — preserva o banner da API e o que foi digitado.
  if (!canEditNow && authorizedTaskId !== task.id) {
    return (
      <ErrorState
        error={{
          message: 'Você não pode editar esta tarefa.',
          action: 'Peça ao autor ou a um administrador do grupo.',
        }}
      >
        <LinkButton
          as={NextLink}
          href={`/tasks/${encodeURIComponent(task.id)}`}
          size="large"
          className={styles.actionLink}
        >
          Voltar para a tarefa
        </LinkButton>
      </ErrorState>
    );
  }

  return <TaskForm key={task.id} groupId={groupId} userId={user.id} task={task} />;
}

export default function EditTaskPage() {
  const router = useRouter();
  const params = useParams<{ taskId?: string }>();
  const taskId = typeof params?.taskId === 'string' ? params.taskId : '';
  const { status, user, error, reload } = useUser();
  const groupId = user?.membership?.groupId;

  function handleBack() {
    if (canGoBackInApp()) {
      router.back();
    } else {
      router.push(taskId ? `/tasks/${encodeURIComponent(taskId)}` : '/');
    }
  }

  return (
    <>
      <PageHeader
        title="Editar tarefa"
        leadingAction={
          <IconButton
            type="button"
            icon={ArrowLeftIcon}
            variant="invisible"
            size="large"
            aria-label="Voltar"
            tooltipDirection="se"
            onClick={handleBack}
            className={styles.backButton}
          />
        }
      />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : groupId ? (
        <div className={layoutStyles.section}>
          <EditTaskContent key={taskId} groupId={groupId} taskId={taskId} user={user} />
        </div>
      ) : (
        <WelcomeState />
      )}
    </>
  );
}
