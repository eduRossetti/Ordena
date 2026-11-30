import {
  PRIORITY_LABELS,
  PRIORITY_VARIANTS,
  STATUS_FILTER_OPTIONS,
  STATUS_LABELS,
  STATUS_VARIANTS,
  filterMine,
  formatAssignees,
  formatDateTime,
  formatDueDate,
  parseStatusFilter,
  reuseLoadedTasks,
} from '@/lib/tasks';

describe('rótulos e variantes de status e prioridade', () => {
  test('cobre todos os valores dos enums de status', () => {
    expect(STATUS_LABELS).toEqual({
      TODO: 'A fazer',
      DONE: 'Feita',
    });
    expect(STATUS_VARIANTS).toEqual({
      TODO: 'secondary',
      DONE: 'success',
    });
    expect(STATUS_FILTER_OPTIONS).toEqual([
      { value: 'TODO', label: 'A fazer' },
      { value: 'DONE', label: 'Feitas' },
    ]);
  });

  test('cobre todos os valores dos enums de prioridade', () => {
    expect(PRIORITY_LABELS).toEqual({
      LOW: 'Baixa',
      MEDIUM: 'Média',
      HIGH: 'Alta',
    });
    expect(PRIORITY_VARIANTS).toEqual({
      LOW: 'secondary',
      MEDIUM: 'attention',
      HIGH: 'danger',
    });
  });
});

describe('parseStatusFilter', () => {
  test.each(['TODO', 'DONE'])('aceita status válido %p', (status) => {
    expect(parseStatusFilter(status)).toBe(status);
  });

  test.each([null, undefined, '', 'DOING', 'done', 'XYZ', 'all', 123])(
    'cai em TODO (A fazer) para valor inválido ou ausente %p',
    (value) => {
      expect(parseStatusFilter(value)).toBe('TODO');
    },
  );
});

describe('filterMine', () => {
  const tasks = [
    { id: '1', assignees: [{ userId: 'u1', name: 'Ana' }] },
    { id: '2', assignees: [{ userId: 'u2', name: 'Bruno' }] },
    {
      id: '3',
      assignees: [
        { userId: 'u2', name: 'Bruno' },
        { userId: 'u1', name: 'Ana' },
      ],
    },
    { id: '4', assignees: [] },
    { id: '5' },
  ];

  test('mantém apenas tarefas em que o usuário é responsável', () => {
    expect(filterMine(tasks, 'u1').map((t) => t.id)).toEqual(['1', '3']);
  });

  test('não quebra com lista vazia ou userId ausente', () => {
    expect(filterMine([], 'u1')).toEqual([]);
    expect(filterMine(tasks, null)).toEqual([]);
    expect(filterMine(null, 'u1')).toEqual([]);
  });
});

describe('formatAssignees', () => {
  test('sem responsáveis', () => {
    expect(formatAssignees([])).toBe('Sem responsável');
    expect(formatAssignees(null)).toBe('Sem responsável');
    expect(formatAssignees(undefined)).toBe('Sem responsável');
  });

  test('1 responsável', () => {
    expect(formatAssignees([{ name: 'Ana' }])).toBe('Ana');
  });

  test('2 responsáveis', () => {
    expect(formatAssignees([{ name: 'Ana' }, { name: 'Bruno' }])).toBe('Ana, Bruno');
  });

  test('3 ou mais responsáveis resumidos com +N', () => {
    expect(formatAssignees([{ name: 'Ana' }, { name: 'Bruno' }, { name: 'Carla' }])).toBe(
      'Ana, Bruno +1',
    );
    expect(
      formatAssignees([{ name: 'Ana' }, { name: 'Bruno' }, { name: 'Carla' }, { name: 'Diego' }]),
    ).toBe('Ana, Bruno +2');
  });
});

describe('reuseLoadedTasks', () => {
  const todo = { id: '1', status: 'TODO' };
  const done = { id: '2', status: 'DONE' };

  test('mesmo filtro: devolve a lista como está (recarga do mesmo pedido)', () => {
    const todos = [todo];
    expect(reuseLoadedTasks(todos, 'TODO', 'TODO')).toBe(todos);
  });

  test('lista carregada com outro status não serve: devolve null', () => {
    expect(reuseLoadedTasks([done], 'DONE', 'TODO')).toBeNull();
    expect(reuseLoadedTasks([], 'DONE', 'TODO')).toBeNull();
    expect(reuseLoadedTasks([todo], 'TODO', 'DONE')).toBeNull();
  });
});

describe('formatDueDate', () => {
  test('formata data em UTC sem deslocar o dia pelo fuso local', () => {
    expect(formatDueDate('2026-12-05T00:00:00.000Z')).toBe('5 de dezembro de 2026');
    expect(formatDueDate('2026-01-01T00:00:00.000Z')).toBe('1 de janeiro de 2026');
  });

  test.each([null, undefined, '', 'abc', 123])(
    'devolve null para valor ausente ou inválido %p',
    (value) => {
      expect(formatDueDate(value)).toBeNull();
    },
  );
});

describe('formatDateTime', () => {
  test('formata data e hora em pt-BR no fuso pedido', () => {
    const iso = '2026-12-05T14:30:00.000Z';
    expect(formatDateTime(iso, { timeZone: 'America/Sao_Paulo' })).toBe('05/12/2026, 11:30');
    expect(formatDateTime(iso, { timeZone: 'UTC' })).toBe('05/12/2026, 14:30');
  });

  test.each([null, undefined, '', 'abc', 123])(
    'devolve null para valor ausente ou inválido %p',
    (value) => {
      expect(formatDateTime(value)).toBeNull();
    },
  );
});
