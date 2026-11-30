'use client';

import { ChecklistIcon } from '@primer/octicons-react';
import { Button } from '@primer/react';
import { useRouter } from 'next/navigation';
import EmptyState from '@/components/ui/EmptyState';
import PageHeader from '@/components/ui/PageHeader';
import styles from './page.module.css';

export default function TaskDetailPage() {
  const router = useRouter();

  function handleBack() {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  }

  return (
    <>
      <PageHeader title="Tarefa" />
      <EmptyState
        icon={ChecklistIcon}
        title="Detalhes da tarefa"
        description="Em breve, os detalhes da tarefa aparecem aqui."
      >
        <Button type="button" size="large" onClick={handleBack} className={styles.backButton}>
          Voltar
        </Button>
      </EmptyState>
    </>
  );
}
