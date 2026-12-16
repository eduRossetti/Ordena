'use client';

import { PlusIcon } from '@primer/octicons-react';
import { IconButton, LinkButton } from '@primer/react';
import NextLink from 'next/link';
import { useRef, useState } from 'react';
import InvitesDialog from '@/components/features/InvitesDialog';
import NotificationBell from '@/components/features/NotificationBell';
import PageHeader from '@/components/ui/PageHeader';
import { useUserInvites } from '@/hooks/useUserInvites';
import styles from './TasksHeader.module.css';

export default function TasksHeader({ canCreate = false }) {
  const [open, setOpen] = useState(false);
  const bellRef = useRef(null);
  const invites = useUserInvites();

  return (
    <PageHeader title="Tarefas">
      <div className={styles.actions}>
        {canCreate ? (
          <>
            <IconButton
              as={NextLink}
              href="/tasks/new"
              type={undefined}
              icon={PlusIcon}
              variant="invisible"
              size="large"
              aria-label="Nova tarefa"
              tooltipDirection="sw"
              className={styles.createMobile}
            />
            <LinkButton
              as={NextLink}
              href="/tasks/new"
              variant="invisible"
              size="large"
              leadingVisual={PlusIcon}
              className={styles.createDesktop}
            >
              Nova tarefa
            </LinkButton>
          </>
        ) : null}
        <NotificationBell
          ref={bellRef}
          count={invites.invites.length}
          onClick={() => setOpen(true)}
        />
      </div>

      {open ? (
        <InvitesDialog invites={invites} returnFocusRef={bellRef} onClose={() => setOpen(false)} />
      ) : null}
    </PageHeader>
  );
}
