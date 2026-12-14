'use client';

import { Heading, Label } from '@primer/react';
import { useEffect, useRef, useState } from 'react';
import GroupActions from '@/components/features/GroupActions';
import GroupInfo from '@/components/features/GroupInfo';
import GroupInvites from '@/components/features/GroupInvites';
import MemberActions from '@/components/features/MemberActions';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import StatusBanner from '@/components/ui/StatusBanner';
import { useGroup } from '@/hooks/useGroup';
import { useGroupMembers } from '@/hooks/useGroupMembers';
import { useUser } from '@/hooks/useUser';
import { ROLE_LABELS, ROLE_VARIANTS, sortMembersByRole } from '@/lib/groups';
import styles from './GroupDetails.module.css';

export default function GroupDetails({ groupId, userId }) {
  const group = useGroup(groupId);
  const members = useGroupMembers(groupId);
  const { user, reload: reloadUser } = useUser();
  const [actionError, setActionError] = useState(null);
  const errorRef = useRef(null);

  const isNotFound =
    (group.status === 'error' && group.error?.statusCode === 404) ||
    (members.status === 'error' && members.error?.statusCode === 404);

  // 404 indica que o usuário saiu/foi removido ou o grupo foi excluído:
  // atualiza o `membership` em memória para refletir o estado real (ex.: WelcomeState).
  useEffect(() => {
    if (isNotFound) reloadUser();
  }, [isNotFound, reloadUser]);

  function handleActionError(error) {
    setActionError(error);
    requestAnimationFrame(() => errorRef.current?.focus());
  }

  if (group.status === 'loading' || members.status === 'loading') {
    return <LoadingState label="Carregando grupo…" />;
  }

  if (group.status === 'error' || members.status === 'error') {
    const failed = group.status === 'error' ? group : members;
    return (
      <ErrorState
        error={failed.error}
        onRetry={() => {
          if (group.status === 'error') group.reload();
          if (members.status === 'error') members.reload();
        }}
      />
    );
  }

  const sortedMembers = sortMembersByRole(members.members);
  // Esconder por cargo é conforto visual: quem decide a permissão é a API.
  const role =
    members.members.find((member) => member.userId === userId)?.role ?? user?.membership?.role;
  const canInvite = role === 'OWNER' || role === 'ADMIN';

  const infoBlock = (
    <div className={styles.infoBlock}>
      <GroupInfo group={group.group} memberCount={sortedMembers.length} />
    </div>
  );

  const membersBlock = (
    <section aria-labelledby="group-members-title" className={styles.members}>
      <Heading as="h2" variant="small" id="group-members-title">
        Membros ({sortedMembers.length})
      </Heading>
      {actionError ? (
        <StatusBanner ref={errorRef} variant="critical" title={actionError.message}>
          {actionError.action}
        </StatusBanner>
      ) : null}
      <ul className={styles.list}>
        {sortedMembers.map((member) => {
          const isCurrentUser = member.userId === userId;
          return (
            <li
              key={member.userId}
              className={isCurrentUser ? `${styles.item} ${styles.currentUser}` : styles.item}
            >
              <span className={styles.person}>
                <span className={styles.personName}>
                  {isCurrentUser ? `${member.name} (você)` : member.name}
                </span>
                <span className={styles.username}>@{member.username}</span>
              </span>
              <span className={styles.trailing}>
                <Label variant={ROLE_VARIANTS[member.role] ?? 'secondary'} className={styles.role}>
                  {ROLE_LABELS[member.role] ?? member.role}
                </Label>
                {!isCurrentUser ? (
                  <MemberActions
                    groupId={groupId}
                    member={member}
                    actorRole={role}
                    onChanged={members.reload}
                    onError={handleActionError}
                    onClearError={() => setActionError(null)}
                    onForbidden={() => {
                      reloadUser();
                      members.reload();
                    }}
                    onOwnershipTransferred={() => {
                      reloadUser();
                      members.reload();
                    }}
                  />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const actionsBlock = (
    <div className={styles.actionsBlock}>
      <GroupActions groupId={groupId} role={role} memberCount={sortedMembers.length} />
    </div>
  );

  // Ordem do DOM = ordem no celular (leitura e Tab). No desktop o grid só posiciona.
  return (
    <div className={canInvite ? `${styles.container} ${styles.withInvites}` : styles.container}>
      {infoBlock}
      {membersBlock}
      {canInvite ? (
        <div className={styles.invitesBlock}>
          <GroupInvites groupId={groupId} />
        </div>
      ) : null}
      {actionsBlock}
    </div>
  );
}
