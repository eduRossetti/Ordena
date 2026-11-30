import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateCreateTask,
} from '@/lib/validation/task';

describe('validateCreateTask', () => {
  test('exporta constantes de limite iguais às do model', () => {
    expect(TASK_TITLE_MAX_LENGTH).toBe(120);
    expect(TASK_DESCRIPTION_MAX_LENGTH).toBe(1000);
  });

  test('aceita tarefa completa válida sem erros', () => {
    const { data, fieldErrors } = validateCreateTask({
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
      assigneeIds: ['u1', 'u2'],
    });
  });

  test('normaliza espaços nas pontas de título e descrição', () => {
    const { data, fieldErrors } = validateCreateTask({
      title: '  Lavar a louça  ',
      description: '  Usar esponja nova  ',
    });

    expect(fieldErrors).toEqual({});
    expect(data).toEqual({
      title: 'Lavar a louça',
      description: 'Usar esponja nova',
      priority: 'MEDIUM',
      dueDate: null,
      assigneeIds: [],
    });
  });

  test('rejeita título vazio ou só com espaços', () => {
    expect(validateCreateTask({ title: '' }).fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
    expect(validateCreateTask({ title: '   ' }).fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
  });

  test('valida limite de 120 caracteres no título (UTF-16)', () => {
    expect(validateCreateTask({ title: 'a'.repeat(120) }).fieldErrors).toEqual({});
    expect(validateCreateTask({ title: 'a'.repeat(121) }).fieldErrors).toEqual({
      title: 'O título da tarefa deve ter no máximo 120 caracteres.',
    });
    expect(validateCreateTask({ title: '🎉'.repeat(60) }).fieldErrors).toEqual({});
    expect(validateCreateTask({ title: '🎉'.repeat(61) }).fieldErrors).toEqual({
      title: 'O título da tarefa deve ter no máximo 120 caracteres.',
    });
  });

  test('converte descrição ausente, vazia ou só espaços em null sem erro', () => {
    for (const description of [undefined, null, '', '   ']) {
      const { data, fieldErrors } = validateCreateTask({ title: 'Comprar café', description });
      expect(fieldErrors).toEqual({});
      expect(data.description).toBeNull();
    }
  });

  test('valida limite de 1000 caracteres na descrição (UTF-16)', () => {
    expect(
      validateCreateTask({ title: 'Comprar café', description: 'a'.repeat(1000) }).fieldErrors,
    ).toEqual({});
    expect(
      validateCreateTask({ title: 'Comprar café', description: 'a'.repeat(1001) }).fieldErrors,
    ).toEqual({
      description: 'A descrição deve ter no máximo 1000 caracteres.',
    });
  });

  test('usa MEDIUM como prioridade padrão e valida valores fora de LOW/MEDIUM/HIGH', () => {
    for (const priority of [undefined, null, '']) {
      const { data, fieldErrors } = validateCreateTask({ title: 'Tarefa', priority });
      expect(fieldErrors).toEqual({});
      expect(data.priority).toBe('MEDIUM');
    }

    for (const priority of ['LOW', 'MEDIUM', 'HIGH']) {
      const { data, fieldErrors } = validateCreateTask({ title: 'Tarefa', priority });
      expect(fieldErrors).toEqual({});
      expect(data.priority).toBe(priority);
    }

    expect(validateCreateTask({ title: 'Tarefa', priority: 'URGENT' }).fieldErrors).toEqual({
      priority: 'Informe uma prioridade válida (LOW, MEDIUM ou HIGH).',
    });
  });

  test('aceita data vazia como null, data válida como string e rejeita datas inválidas', () => {
    for (const dueDate of [undefined, null, '', '   ']) {
      const { data, fieldErrors } = validateCreateTask({ title: 'Tarefa', dueDate });
      expect(fieldErrors).toEqual({});
      expect(data.dueDate).toBeNull();
    }

    const valid = validateCreateTask({ title: 'Tarefa', dueDate: '2026-12-05' });
    expect(valid.fieldErrors).toEqual({});
    expect(valid.data.dueDate).toBe('2026-12-05');

    for (const dueDate of ['2026-13-40', 'abc']) {
      expect(validateCreateTask({ title: 'Tarefa', dueDate }).fieldErrors).toEqual({
        dueDate: 'Informe uma data válida.',
      });
    }
  });

  test('rejeita data incompleta no campo (badInput), mesmo com valor vazio', () => {
    const { data, fieldErrors } = validateCreateTask(
      { title: 'Tarefa', dueDate: '' },
      { dueDateBadInput: true },
    );
    expect(fieldErrors).toEqual({ dueDate: 'Informe uma data válida.' });
    expect(data.dueDate).toBeNull();

    expect(
      validateCreateTask({ title: 'Tarefa', dueDate: '' }, { dueDateBadInput: false }).fieldErrors,
    ).toEqual({});
  });

  test('usa [] como padrão de assigneeIds e remove duplicatas mantendo ordem', () => {
    expect(validateCreateTask({ title: 'Tarefa' }).data.assigneeIds).toEqual([]);
    expect(
      validateCreateTask({ title: 'Tarefa', assigneeIds: ['u1', 'u2', 'u1', 'u3', 'u2'] }).data
        .assigneeIds,
    ).toEqual(['u1', 'u2', 'u3']);
  });

  test('não quebra com valores ausentes ou não-string', () => {
    expect(validateCreateTask().fieldErrors).toEqual({
      title: 'Informe o título da tarefa.',
    });
    expect(
      validateCreateTask({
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
        assigneeIds: [],
      },
      fieldErrors: {
        title: 'Informe o título da tarefa.',
      },
    });
  });
});
