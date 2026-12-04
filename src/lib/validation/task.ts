import type { TaskPriority } from '@/types/api';

/**
 * Validação no navegador do formulário de criação e edição de tarefa.
 *
 * Espelha `createSchema` e `updateSchema` (src/models/task.ts): mudou uma regra
 * ou mensagem lá, mude aqui também. A API continua sendo quem decide; isto só
 * antecipa o erro para mostrá-lo no campo.
 *
 * Nota sobre `dueDate`: o input `type="date"` produz `YYYY-MM-DD` e enviamos a string
 * como está; o backend converte com `new Date('YYYY-MM-DD')` (meia-noite UTC).
 * Ao exibir `dueDate`, formate com `timeZone: 'UTC'` para evitar deslocar
 * para o dia anterior em fusos negativos (como o Brasil).
 */

export const TASK_TITLE_MAX_LENGTH = 120;
export const TASK_DESCRIPTION_MAX_LENGTH = 1000;

export type TaskField = 'title' | 'description' | 'priority' | 'dueDate';
export type TaskInputField = TaskField | 'assigneeIds';
export type FieldErrors<K extends string> = Partial<Record<K, string>>;
export type ValidationResult<D, K extends string> = {
  data: D;
  fieldErrors: FieldErrors<K>;
};

export type TaskFormData = {
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeIds: string[];
};

const VALID_PRIORITIES = new Set<unknown>(['LOW', 'MEDIUM', 'HIGH']);

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function titleError(title: string): string | undefined {
  if (!title) return 'Informe o título da tarefa.';
  if (title.length > TASK_TITLE_MAX_LENGTH) {
    return `O título da tarefa deve ter no máximo ${TASK_TITLE_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function descriptionError(description: string | null): string | undefined {
  if (description && description.length > TASK_DESCRIPTION_MAX_LENGTH) {
    return `A descrição deve ter no máximo ${TASK_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function priorityError(priority: unknown): string | undefined {
  if (!VALID_PRIORITIES.has(priority)) {
    return 'Informe uma prioridade válida (LOW, MEDIUM ou HIGH).';
  }
  return undefined;
}

function dueDateError(dueDate: string | null, badInput: boolean): string | undefined {
  if (badInput || (dueDate !== null && Number.isNaN(Date.parse(dueDate)))) {
    return 'Informe uma data válida.';
  }
  return undefined;
}

function normalizePriority(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return 'MEDIUM';
  return value;
}

function normalizeAssigneeIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.filter((id): id is string => typeof id === 'string' && id.trim() !== '')),
  ];
}

function collectErrors<K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as FieldErrors<K>;
}

/**
 * Devolve `data` já normalizado (como a API normaliza) e `fieldErrors` ({} se válido).
 *
 * `dueDateBadInput`: `validity.badInput` do `<input type="date">`. Com a data digitada pela
 * metade, o navegador entrega `value === ''`; sem esse sinal, a data sumiria sem aviso.
 */
export function validateTaskForm(
  values: Partial<Record<TaskInputField, unknown>> = {},
  { dueDateBadInput = false }: { dueDateBadInput?: boolean } = {},
): ValidationResult<TaskFormData, TaskField> {
  const title = asString(values?.title).trim();
  const trimmedDescription = asString(values?.description).trim();
  const description = trimmedDescription === '' ? null : trimmedDescription;
  const priority = normalizePriority(values?.priority);
  const trimmedDueDate = asString(values?.dueDate).trim();
  const dueDate = trimmedDueDate === '' ? null : trimmedDueDate;
  const assigneeIds = normalizeAssigneeIds(values?.assigneeIds);

  const data: TaskFormData = {
    title,
    description,
    priority: priority as TaskPriority,
    dueDate,
    assigneeIds,
  };
  const fieldErrors = collectErrors({
    title: titleError(data.title),
    description: descriptionError(data.description),
    priority: priorityError(priority),
    dueDate: dueDateError(data.dueDate, dueDateBadInput),
  });

  return { data, fieldErrors };
}
