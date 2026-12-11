import {
  ROLE_LABELS,
  canChangeMemberRole,
  canDeleteGroup,
  canEditGroup,
  canRemoveMember,
  canTransferOwnership,
  sortMembersByRole,
} from '@/lib/groups';

describe('lib/groups', () => {
  test('rotula os cargos em pt-BR', () => {
    expect(ROLE_LABELS).toEqual({ OWNER: 'Dono', ADMIN: 'Administrador', MEMBER: 'Membro' });
  });

  test('ordena Dono, Administradores e Membros sem mexer na ordem dentro do cargo', () => {
    const members = [
      { userId: '1', role: 'MEMBER' },
      { userId: '2', role: 'ADMIN' },
      { userId: '3', role: 'OWNER' },
      { userId: '4', role: 'MEMBER' },
      { userId: '5', role: 'ADMIN' },
    ];

    const sorted = sortMembersByRole(members);

    expect(sorted.map((m) => m.userId)).toEqual(['3', '2', '5', '1', '4']);
    expect(members[0].userId).toBe('1');
  });

  test('coloca cargos desconhecidos no fim da lista', () => {
    const members = [
      { userId: '1', role: 'GUEST' },
      { userId: '2', role: 'MEMBER' },
      { userId: '3', role: 'OWNER' },
    ];

    expect(sortMembersByRole(members).map((m) => m.userId)).toEqual(['3', '2', '1']);
  });

  test('devolve lista vazia quando a entrada não é array', () => {
    expect(sortMembersByRole(null)).toEqual([]);
    expect(sortMembersByRole(undefined)).toEqual([]);
  });
});

describe('canRemoveMember', () => {
  test('o dono remove administradores e membros', () => {
    expect(canRemoveMember('OWNER', 'ADMIN')).toBe(true);
    expect(canRemoveMember('OWNER', 'MEMBER')).toBe(true);
  });

  test('o administrador remove só membros comuns', () => {
    expect(canRemoveMember('ADMIN', 'MEMBER')).toBe(true);
    expect(canRemoveMember('ADMIN', 'ADMIN')).toBe(false);
    expect(canRemoveMember('ADMIN', 'OWNER')).toBe(false);
  });

  test('membro comum não remove ninguém', () => {
    expect(canRemoveMember('MEMBER', 'MEMBER')).toBe(false);
    expect(canRemoveMember('MEMBER', 'ADMIN')).toBe(false);
  });

  test('ninguém remove o dono por aqui (sair do grupo é outro fluxo)', () => {
    expect(canRemoveMember('OWNER', 'OWNER')).toBe(false);
  });

  test('cargos desconhecidos ou ausentes não liberam nada', () => {
    expect(canRemoveMember(undefined, 'MEMBER')).toBe(false);
    expect(canRemoveMember('GUEST', 'MEMBER')).toBe(false);
    expect(canRemoveMember('OWNER', 'GUEST')).toBe(false);
  });
});

describe('canChangeMemberRole', () => {
  test('só o dono muda cargos, e só de administrador e membro', () => {
    expect(canChangeMemberRole('OWNER', 'ADMIN')).toBe(true);
    expect(canChangeMemberRole('OWNER', 'MEMBER')).toBe(true);
  });

  test('o cargo do dono não muda por aqui', () => {
    expect(canChangeMemberRole('OWNER', 'OWNER')).toBe(false);
  });

  test('administrador e membro não mudam cargos', () => {
    expect(canChangeMemberRole('ADMIN', 'MEMBER')).toBe(false);
    expect(canChangeMemberRole('ADMIN', 'ADMIN')).toBe(false);
    expect(canChangeMemberRole('MEMBER', 'MEMBER')).toBe(false);
  });

  test('cargos desconhecidos ou ausentes não liberam nada', () => {
    expect(canChangeMemberRole(undefined, 'MEMBER')).toBe(false);
    expect(canChangeMemberRole('OWNER', 'GUEST')).toBe(false);
  });
});

describe('canEditGroup', () => {
  test('dono e administrador editam nome e descrição', () => {
    expect(canEditGroup('OWNER')).toBe(true);
    expect(canEditGroup('ADMIN')).toBe(true);
  });

  test('membro comum, cargo desconhecido ou ausente não editam', () => {
    expect(canEditGroup('MEMBER')).toBe(false);
    expect(canEditGroup('GUEST')).toBe(false);
    expect(canEditGroup(undefined)).toBe(false);
  });
});

describe('canDeleteGroup', () => {
  test('só o dono apaga o grupo', () => {
    expect(canDeleteGroup('OWNER')).toBe(true);
    expect(canDeleteGroup('ADMIN')).toBe(false);
    expect(canDeleteGroup('MEMBER')).toBe(false);
    expect(canDeleteGroup(undefined)).toBe(false);
  });
});

describe('canTransferOwnership', () => {
  test('o dono transfere a posse para administrador ou membro', () => {
    expect(canTransferOwnership('OWNER', 'ADMIN')).toBe(true);
    expect(canTransferOwnership('OWNER', 'MEMBER')).toBe(true);
  });

  test('não há transferência para o próprio dono', () => {
    expect(canTransferOwnership('OWNER', 'OWNER')).toBe(false);
  });

  test('só o dono transfere', () => {
    expect(canTransferOwnership('ADMIN', 'MEMBER')).toBe(false);
    expect(canTransferOwnership('MEMBER', 'MEMBER')).toBe(false);
    expect(canTransferOwnership(undefined, 'MEMBER')).toBe(false);
  });
});
