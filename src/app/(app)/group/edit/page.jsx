'use client';

import { LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useState } from 'react';
import EditGroupForm from '@/components/features/EditGroupForm';
import WelcomeState from '@/components/features/WelcomeState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import { useUser } from '@/hooks/useUser';
import { canEditGroup } from '@/lib/groups';
import styles from '../../layout.module.css';

export default function EditGroupPage() {
  const { status, user, error, reload } = useUser();
  const [authorizedGroupId, setAuthorizedGroupId] = useState(null);
  const groupId = user?.membership?.groupId;
  const canEditNow = canEditGroup(user?.membership?.role);

  if (groupId && canEditNow && authorizedGroupId !== groupId) {
    setAuthorizedGroupId(groupId);
  }

  // Depois que o formulário abriu, não desmonta quando `reloadUser()` atualiza o papel
  // após um 403 ao salvar — preserva o banner da API e o que foi digitado.
  const canShowForm = groupId && (canEditNow || authorizedGroupId === groupId);

  return (
    <>
      <PageHeader title="Editar grupo" />

      {status === 'loading' ? (
        <LoadingState />
      ) : status === 'error' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : canShowForm ? (
        <div className={`${styles.section} ${styles.narrow}`}>
          <EditGroupForm groupId={groupId} />
        </div>
      ) : groupId ? (
        <ErrorState
          error={{
            message: 'Você não pode editar este grupo.',
            action: 'Peça ao dono ou a um administrador do grupo.',
          }}
        >
          <LinkButton as={NextLink} href="/group" size="large">
            Voltar para o grupo
          </LinkButton>
        </ErrorState>
      ) : (
        <WelcomeState />
      )}
    </>
  );
}
