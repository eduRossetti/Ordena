import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateTaskForm,
} from '@/lib/validation/task';

describe('validateTaskForm', () => {
  test('exporta constantes de limite iguais às do model', () => {
    expect(TASK_TITLE_MAX_LENGTH).toBe(120);
    expect(TASK_DESCRIPTION_MAX_LENGTH).toBe(1000);
  });

  test('aceita tarefa completa válida sem erros', () => {
    const { data, fieldErrors } = validateTaskForm({
      title: 'Pagar conta de luz',
      description: 'Vencimento no dia 10 pelo app do banco.',
      priority: 'HIGH',
      dueDate: '2026-12-05',
      assigneeIds: ['u1', 'u2'],
    });

    expect(fieldErrors).toEqual({});
    expect(data).toEqual({
      title: 'Pagar conta de luz',
      description: 'Vencimento no dia 10 pelo app do banco.',
      priority: 'HIGH',
      dueDate: '2026-12-05',
      recurrenceDays: [],
      assigneeIds: ['u1', 'u2'],
    });
  });

  test('normaliza espaços nas pontas de título e descrição', () => {
    const { data, fieldErrors } = validateTaskForm({
      title: '  Lavar a louça  ',
      description: '  Usar esponja nova  ',
    });

    expect(fieldErrors).toEqual({});
    expect(data).toEqual({
      title: 'Lavar a louça',
      description: 'Usar esponja nova',
      priority: 'MEDIUM',
      dueDate: null,
      recurrenceDays: [],
      assigneeIds: [],
    });
  });

  test('rejeita título vazio ou só com espaços', () => {
    expect(validateTaskForm({ title: '' }).fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
    expect(validateTaskForm({ title: '   ' }).fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
  });

  test('valida limite de 120 caracteres no título (UTF-16)', () => {
    expect(validateTaskForm({ title: 'a'.repeat(120) }).fieldErrors).toEqual({});
    expect(validateTaskForm({ title: 'a'.repeat(121) }).fieldErrors).toEqual({
      title: 'O título da tarefa deve ter no máximo 120 caracteres.',
    });
    expect(validateTaskForm({ title: '🎉'.repeat(60) }).fieldErrors).toEqual({});
    expect(validateTaskForm({ title: '🎉'.repeat(61) }).fieldErrors).toEqual({
      title: 'O título da tarefa deve ter no máximo 120 caracteres.',
    });
  });

  test('converte descrição ausente, vazia ou só espaços em null sem erro', () => {
    for (const description of [undefined, null, '', '   ']) {
      const { data, fieldErrors } = validateTaskForm({ title: 'Comprar café', description });
      expect(fieldErrors).toEqual({});
      expect(data.description).toBeNull();
    }
  });

  test('valida limite de 1000 caracteres na descrição (UTF-16)', () => {
    expect(
      validateTaskForm({ title: 'Comprar café', description: 'a'.repeat(1000) }).fieldErrors,
    ).toEqual({});
    expect(
      validateTaskForm({ title: 'Comprar café', description: 'a'.repeat(1001) }).fieldErrors,
    ).toEqual({
      description: 'A descrição deve ter no máximo 1000 caracteres.',
    });
  });

  test('usa MEDIUM como prioridade padrão e valida valores fora de LOW/MEDIUM/HIGH', () => {
    for (const priority of [undefined, null, '']) {
      const { data, fieldErrors } = validateTaskForm({ title: 'Tarefa', priority });
      expect(fieldErrors).toEqual({});
      expect(data.priority).toBe('MEDIUM');
    }

    for (const priority of ['LOW', 'MEDIUM', 'HIGH']) {
      const { data, fieldErrors } = validateTaskForm({ title: 'Tarefa', priority });
      expect(fieldErrors).toEqual({});
      expect(data.priority).toBe(priority);
    }

    expect(validateTaskForm({ title: 'Tarefa', priority: 'URGENT' }).fieldErrors).toEqual({
      priority: 'Informe uma prioridade válida (LOW, MEDIUM ou HIGH).',
    });
  });

  test('aceita data vazia como null, data válida como string e rejeita datas inválidas', () => {
    for (const dueDate of [undefined, null, '', '   ']) {
      const { data, fieldErrors } = validateTaskForm({ title: 'Tarefa', dueDate });
      expect(fieldErrors).toEqual({});
      expect(data.dueDate).toBeNull();
    }

    const valid = validateTaskForm({ title: 'Tarefa', dueDate: '2026-12-05' });
    expect(valid.fieldErrors).toEqual({});
    expect(valid.data.dueDate).toBe('2026-12-05');

    for (const dueDate of ['2026-13-40', 'abc']) {
      expect(validateTaskForm({ title: 'Tarefa', dueDate }).fieldErrors).toEqual({
        dueDate: 'Informe uma data válida.',
      });
    }
  });

  test('rejeita data incompleta no campo (badInput), mesmo com valor vazio', () => {
    const { data, fieldErrors } = validateTaskForm(
      { title: 'Tarefa', dueDate: '' },
      { dueDateBadInput: true },
    );
    expect(fieldErrors).toEqual({ dueDate: 'Informe uma data válida.' });
    expect(data.dueDate).toBeNull();

    expect(
      validateTaskForm({ title: 'Tarefa', dueDate: '' }, { dueDateBadInput: false }).fieldErrors,
    ).toEqual({});
  });

  test('usa [] como padrão de assigneeIds e remove duplicatas mantendo ordem', () => {
    expect(validateTaskForm({ title: 'Tarefa' }).data.assigneeIds).toEqual([]);
    expect(
      validateTaskForm({ title: 'Tarefa', assigneeIds: ['u1', 'u2', 'u1', 'u3', 'u2'] }).data
        .assigneeIds,
    ).toEqual(['u1', 'u2', 'u3']);
  });

  test('valida repetição semanal: exige ao menos um dia quando ligada e limpa dueDate', () => {
    const missingDays = validateTaskForm({
      title: 'Regar plantas',
      repeat: true,
      recurrenceDays: [],
      dueDate: '2026-12-20',
    });
    expect(missingDays.fieldErrors).toEqual({
      recurrenceDays: 'Escolha ao menos um dia da semana.',
    });
    expect(missingDays.data.dueDate).toBeNull();
    expect(missingDays.data.recurrenceDays).toEqual([]);

    const validRecurring = validateTaskForm(
      {
        title: 'Regar plantas',
        repeat: true,
        recurrenceDays: ['FRI', 'MON', 'INVALID', 'MON'],
        dueDate: '2026-12-20',
      },
      { dueDateBadInput: true },
    );
    expect(validRecurring.fieldErrors).toEqual({});
    expect(validRecurring.data.recurrenceDays).toEqual(['MON', 'FRI']);
    expect(validRecurring.data.dueDate).toBeNull();

    const turnedOff = validateTaskForm({
      title: 'Tarefa comum',
      repeat: false,
      recurrenceDays: ['MON', 'FRI'],
      dueDate: '2026-12-20',
    });
    expect(turnedOff.fieldErrors).toEqual({});
    expect(turnedOff.data.recurrenceDays).toEqual([]);
    expect(turnedOff.data.dueDate).toBe('2026-12-20');
  });

  test('não quebra com valores ausentes ou não-string', () => {
    expect(validateTaskForm().fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
    expect(
      validateTaskForm({
        title: undefined,
        description: null,
        priority: undefined,
        dueDate: null,
        assigneeIds: null,
      }),
    ).toEqual({
      data: {
        title: '',
        description: null,
        priority: 'MEDIUM',
        dueDate: null,
        recurrenceDays: [],
        assigneeIds: [],
      },
      fieldErrors: {
        title: 'Informe o título da tarefa.',
      },
    });
  });
});
