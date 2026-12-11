export const ROLE_LABELS = {
  OWNER: 'Dono',
  ADMIN: 'Administrador',
  MEMBER: 'Membro',
};

export const ROLE_VARIANTS = {
  OWNER: 'attention',
  ADMIN: 'accent',
  MEMBER: 'secondary',
};

const ROLE_ORDER = ['OWNER', 'ADMIN', 'MEMBER'];

/** Ordena membros por cargo (Dono, Administradores, Membros), mantendo a ordem da API dentro de cada cargo. */
export function sortMembersByRole(members) {
  if (!Array.isArray(members)) return [];
  const rank = (role) => {
    const index = ROLE_ORDER.indexOf(role);
    return index === -1 ? ROLE_ORDER.length : index;
  };
  return [...members].sort((a, b) => rank(a.role) - rank(b.role));
}

const MANAGEABLE_ROLES = ['ADMIN', 'MEMBER'];

/**
 * Se `actorRole` pode remover um membro com cargo `targetRole` (espelha `removeMember` em
 * src/models/group.js): o dono remove administradores e membros; o administrador, só membros.
 * Só esconde botões; a API decide.
 */
export function canRemoveMember(actorRole, targetRole) {
  if (actorRole === 'OWNER') return MANAGEABLE_ROLES.includes(targetRole);
  if (actorRole === 'ADMIN') return targetRole === 'MEMBER';
  return false;
}

/**
 * Se `actorRole` pode promover/rebaixar um membro com cargo `targetRole` (espelha
 * `updateMemberRole`): só o dono, e nunca o cargo do dono. Só esconde botões; a API decide.
 */
export function canChangeMemberRole(actorRole, targetRole) {
  return actorRole === 'OWNER' && MANAGEABLE_ROLES.includes(targetRole);
}

/** Dono e administradores editam nome e descrição (espelha `update` no model). */
export function canEditGroup(role) {
  return role === 'OWNER' || role === 'ADMIN';
}

/** Só o dono apaga o grupo (espelha `remove` no model). */
export function canDeleteGroup(role) {
  return role === 'OWNER';
}

/** Só o dono transfere a posse, e para quem não é o dono (espelha `transferOwnership`). */
export function canTransferOwnership(actorRole, targetRole) {
  return actorRole === 'OWNER' && MANAGEABLE_ROLES.includes(targetRole);
}
