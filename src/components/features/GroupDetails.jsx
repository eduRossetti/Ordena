'use client';

import { PersonAddIcon } from '@primer/octicons-react';
import { Button, Heading, Label } from '@primer/react';
import { useEffect, useRef, useState } from 'react';
import GroupActions from '@/components/features/GroupActions';
import GroupInfo from '@/components/features/GroupInfo';
import GroupInvites from '@/components/features/GroupInvites';
import InviteMemberDialog from '@/components/features/InviteMemberDialog';
import MemberActions from '@/components/features/MemberActions';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageHeader from '@/components/ui/PageHeader';
import StatusBanner from '@/components/ui/StatusBanner';
import { useGroup } from '@/hooks/useGroup';
import { useGroupMembers } from '@/hooks/useGroupMembers';
import { usePendingInvites } from '@/hooks/usePendingInvites';
import { isGroupUnavailable, useAwaitingUser, useUser } from '@/hooks/useUser';
import { ROLE_LABELS, ROLE_VARIANTS, sortMembersByRole } from '@/lib/groups';
import styles from './GroupDetails.module.css';

export default function GroupDetails({ groupId, userId }) {
  const group = useGroup(groupId);
  const members = useGroupMembers(groupId);
  const { user, reload: reloadUser } = useUser();
  const [actionError, setActionError] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const errorRef = useRef(null);
  const inviteButtonRef = useRef(null);

  // Esconder por cargo é conforto visual: quem decide a permissão é a API.
  const role =
    members.members.find((member) => member.userId === userId)?.role ?? user?.membership?.role;
  const canInvite = role === 'OWNER' || role === 'ADMIN';
  // Sem `groupId` o hook não busca: quem não pode convidar nem pede a lista.
  const pendingInvites = usePendingInvites(canInvite ? groupId : null);

  // 403/404 com o usuário só do cache: o grupo salvo pode ter ficado para trás e o `/user` em curso
  // já vai corrigir. Mostrar o erro (ou recarregar o usuário) agora seria um falso alarme.
  const awaitingUser = useAwaitingUser();
  const groupMayBeStale =
    awaitingUser &&
    ((group.status === 'error' && isGroupUnavailable(group.error)) ||
      (members.status === 'error' && isGroupUnavailable(members.error)));

  const isNotFound =
    !awaitingUser &&
    ((group.status === 'error' && group.error?.statusCode === 404) ||
      (members.status === 'error' && members.error?.statusCode === 404));

  // 404 indica que o usuário saiu/foi removido ou o grupo foi excluído:
  // atualiza o `membership` em memória para refletir o estado real (ex.: WelcomeState).
  useEffect(() => {
    if (isNotFound) reloadUser();
  }, [isNotFound, reloadUser]);

  function handleActionError(error) {
    setActionError(error);
    requestAnimationFrame(() => errorRef.current?.focus());
  }

  // O cabeçalho mora aqui porque a engrenagem depende do cargo e dos membros carregados.
  const header = (actions) => <PageHeader title="Grupo">{actions}</PageHeader>;

  if (group.status === 'loading' || members.status === 'loading' || groupMayBeStale) {
    return (
      <>
        {header()}
        <LoadingState label="Carregando grupo…" />
      </>
    );
  }

  if (group.status === 'error' || members.status === 'error') {
    const failed = group.status === 'error' ? group : members;
    return (
      <>
        {header()}
        <ErrorState
          error={failed.error}
          onRetry={() => {
            if (group.status === 'error') group.reload();
            if (members.status === 'error') members.reload();
          }}
        />
      </>
    );
  }

  const sortedMembers = sortMembersByRole(members.members);
  const infoBlock = (
    <div className={styles.infoBlock}>
      <GroupInfo group={group.group} memberCount={sortedMembers.length} />
    </div>
  );

  const membersBlock = (
    <section aria-labelledby="group-members-title" className={styles.members}>
      <div className={styles.membersHeader}>
        <Heading as="h2" variant="small" id="group-members-title">
          Membros ({sortedMembers.length})
        </Heading>
        {canInvite ? (
          <Button
            ref={inviteButtonRef}
            type="button"
            size="small"
            leadingVisual={PersonAddIcon}
            onClick={() => setInviteOpen(true)}
            className={styles.inviteButton}
          >
            Convidar
          </Button>
        ) : null}
      </div>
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
                <span className={styles.actionSlot}>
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
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  // Convites pendentes (ou erro ao carregá-los) ocupam um bloco próprio; sem eles, o bloco não existe.
  const hasInvitesBlock =
    canInvite && (pendingInvites.status === 'error' || pendingInvites.invites.length > 0);

  // Ordem do DOM = ordem no celular (leitura e Tab). No desktop o grid só posiciona.
  return (
    <>
      {header(
        <GroupActions
          groupId={groupId}
          role={role}
          memberCount={sortedMembers.length}
          onError={handleActionError}
          onClearError={() => setActionError(null)}
        />,
      )}
      <div
        className={hasInvitesBlock ? `${styles.container} ${styles.withInvites}` : styles.container}
      >
        {infoBlock}
        {membersBlock}
        {hasInvitesBlock ? (
          <div className={styles.invitesBlock}>
            <GroupInvites groupId={groupId} pendingInvites={pendingInvites} />
          </div>
        ) : null}
        {inviteOpen ? (
          <InviteMemberDialog
            groupId={groupId}
            returnFocusRef={inviteButtonRef}
            onClose={() => setInviteOpen(false)}
            onInvited={pendingInvites.reload}
            onForbidden={reloadUser}
          />
        ) : null}
      </div>
    </>
  );
}
