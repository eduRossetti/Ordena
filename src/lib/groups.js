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
