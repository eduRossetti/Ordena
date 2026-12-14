import { sortWeekdays } from '@/lib/recurrence';

/**
 * Validação no navegador do formulário de criação e edição de tarefa.
 *
 * Espelha `createSchema` e `updateSchema` (src/models/task.js): mudou uma regra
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

const VALID_PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH']);

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function titleError(title) {
  if (!title) return 'Informe o título da tarefa.';
  if (title.length > TASK_TITLE_MAX_LENGTH) {
    return `O título da tarefa deve ter no máximo ${TASK_TITLE_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function descriptionError(description) {
  if (description && description.length > TASK_DESCRIPTION_MAX_LENGTH) {
    return `A descrição deve ter no máximo ${TASK_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function priorityError(priority) {
  if (!VALID_PRIORITIES.has(priority)) {
    return 'Informe uma prioridade válida (LOW, MEDIUM ou HIGH).';
  }
  return undefined;
}

function dueDateError(dueDate, badInput) {
  if (badInput || (dueDate !== null && Number.isNaN(Date.parse(dueDate)))) {
    return 'Informe uma data válida.';
  }
  return undefined;
}

function normalizePriority(value) {
  if (value === undefined || value === null || value === '') return 'MEDIUM';
  return value;
}

function normalizeAssigneeIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id) => typeof id === 'string' && id.trim() !== ''))];
}

function collectErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/**
 * Devolve `data` já normalizado (como a API normaliza) e `fieldErrors` ({} se válido).
 *
 * `dueDateBadInput`: `validity.badInput` do `<input type="date">`. Com a data digitada pela
 * metade, o navegador entrega `value === ''`; sem esse sinal, a data sumiria sem aviso.
 */
export function validateTaskForm(values = {}, { dueDateBadInput = false } = {}) {
  const title = asString(values?.title).trim();
  const trimmedDescription = asString(values?.description).trim();
  const description = trimmedDescription === '' ? null : trimmedDescription;
  const priority = normalizePriority(values?.priority);
  const repeat = Boolean(values?.repeat);
  const recurrenceDays = repeat ? sortWeekdays(values?.recurrenceDays) : [];
  const trimmedDueDate = asString(values?.dueDate).trim();
  const dueDate = repeat ? null : trimmedDueDate === '' ? null : trimmedDueDate;
  const assigneeIds = normalizeAssigneeIds(values?.assigneeIds);

  const data = { title, description, priority, dueDate, recurrenceDays, assigneeIds };
  const fieldErrors = collectErrors({
    title: titleError(data.title),
    description: descriptionError(data.description),
    priority: priorityError(data.priority),
    recurrenceDays:
      repeat && recurrenceDays.length === 0 ? 'Escolha ao menos um dia da semana.' : undefined,
    dueDate: repeat ? undefined : dueDateError(data.dueDate, dueDateBadInput),
  });

  return { data, fieldErrors };
}
