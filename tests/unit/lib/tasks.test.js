import {
  PRIORITY_LABELS,
  PRIORITY_VARIANTS,
  STATUS_FILTER_OPTIONS,
  STATUS_LABELS,
  STATUS_VARIANTS,
  canManageTask,
  filterMine,
  formatAssignees,
  formatDateTime,
  formatDueDate,
  parseStatusFilter,
  reuseLoadedTasks,
  sameIds,
  taskToFormValues,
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
      { value: 'RECURRING', label: 'Recorrentes' },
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
  test.each(['TODO', 'DONE', 'RECURRING'])('aceita filtro válido %p', (status) => {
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

describe('canManageTask', () => {
  const taskFromAuthor = { id: 't1', createdBy: { id: 'author-1' } };
  const taskWithoutAuthor = { id: 't2', createdBy: null };

  test('permite sempre para OWNER e ADMIN, mesmo se autor excluiu a conta', () => {
    const owner = { id: 'u-owner', membership: { role: 'OWNER' } };
    const admin = { id: 'u-admin', membership: { role: 'ADMIN' } };

    expect(canManageTask(taskFromAuthor, owner)).toBe(true);
    expect(canManageTask(taskWithoutAuthor, owner)).toBe(true);
    expect(canManageTask(taskFromAuthor, admin)).toBe(true);
    expect(canManageTask(taskWithoutAuthor, admin)).toBe(true);
  });

  test('permite para MEMBER somente quando é o autor da tarefa', () => {
    const author = { id: 'author-1', membership: { role: 'MEMBER' } };
    const otherMember = { id: 'member-2', membership: { role: 'MEMBER' } };

    expect(canManageTask(taskFromAuthor, author)).toBe(true);
    expect(canManageTask(taskFromAuthor, otherMember)).toBe(false);
    expect(canManageTask(taskWithoutAuthor, author)).toBe(false);
  });

  test('devolve false quando tarefa ou membership está ausente', () => {
    const owner = { id: 'u-owner', membership: { role: 'OWNER' } };
    const noGroup = { id: 'author-1', membership: null };

    expect(canManageTask(null, owner)).toBe(false);
    expect(canManageTask(undefined, owner)).toBe(false);
    expect(canManageTask(taskFromAuthor, null)).toBe(false);
    expect(canManageTask(taskFromAuthor, noGroup)).toBe(false);
  });
});

describe('taskToFormValues', () => {
  test('converte tarefa completa para valores do formulário', () => {
    expect(
      taskToFormValues({
        title: 'Comprar café',
        description: 'Moído na hora',
        priority: 'HIGH',
        dueDate: '2026-12-05T00:00:00.000Z',
        assignees: [
          { userId: 'u1', name: 'Ana', username: 'ana' },
          { userId: 'u2', name: 'Bruno', username: 'bruno' },
        ],
      }),
    ).toEqual({
      title: 'Comprar café',
      description: 'Moído na hora',
      priority: 'HIGH',
      dueDate: '2026-12-05',
      repeat: false,
      recurrenceDays: [],
      assigneeIds: ['u1', 'u2'],
    });
  });

  test('converte tarefa recorrente com repeat=true e dias ordenados', () => {
    expect(
      taskToFormValues({
        title: 'Regar plantas',
        priority: 'LOW',
        dueDate: null,
        recurrenceDays: ['FRI', 'MON', 'MON'],
        assignees: [],
      }),
    ).toEqual({
      title: 'Regar plantas',
      description: '',
      priority: 'LOW',
      dueDate: '',
      repeat: true,
      recurrenceDays: ['MON', 'FRI'],
      assigneeIds: [],
    });
  });

  test('converte campos nulos ou ausentes para valores vazios/padrão', () => {
    expect(
      taskToFormValues({
        title: 'Sem extras',
        description: null,
        priority: 'LOW',
        dueDate: null,
        assignees: [],
      }),
    ).toEqual({
      title: 'Sem extras',
      description: '',
      priority: 'LOW',
      dueDate: '',
      repeat: false,
      recurrenceDays: [],
      assigneeIds: [],
    });

    expect(taskToFormValues({})).toEqual({
      title: '',
      description: '',
      priority: 'MEDIUM',
      dueDate: '',
      repeat: false,
      recurrenceDays: [],
      assigneeIds: [],
    });
  });

  test('ignora dueDate inválida ao converter', () => {
    expect(taskToFormValues({ title: 'X', dueDate: 'invalida' }).dueDate).toBe('');
  });
});

describe('sameIds', () => {
  test('compara listas de ids sem considerar ordem nem repetições', () => {
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameIds(['a', 'a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameIds([], [])).toBe(true);
  });

  test('é falso quando algum id muda, falta ou sobra', () => {
    expect(sameIds(['a'], ['a', 'b'])).toBe(false);
    expect(sameIds(['a', 'b'], ['a', 'c'])).toBe(false);
    expect(sameIds(['a'], [])).toBe(false);
  });

  test('trata valores que não são lista como lista vazia', () => {
    expect(sameIds(undefined, [])).toBe(true);
    expect(sameIds(null, ['a'])).toBe(false);
  });
});
