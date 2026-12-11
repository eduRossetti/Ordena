import { ROLE_LABELS, sortMembersByRole } from '@/lib/groups';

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
