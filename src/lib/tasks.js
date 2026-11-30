/**
 * Rótulos, variantes de apresentação e helpers puros de tarefas.
 *
 * Espelha `statusSchema` e `prioritySchema` de `src/models/task.js` (e enums do Prisma):
 * mudou os valores lá, atualize aqui também.
 */

export const STATUS_LABELS = {
  TODO: 'A fazer',
  DONE: 'Feita',
};

export const STATUS_VARIANTS = {
  TODO: 'secondary',
  DONE: 'success',
};

export const PRIORITY_LABELS = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
};

export const PRIORITY_VARIANTS = {
  LOW: 'secondary',
  MEDIUM: 'attention',
  HIGH: 'danger',
};

export const STATUS_FILTER_OPTIONS = [
  { value: 'TODO', label: 'A fazer' },
  { value: 'DONE', label: 'Feitas' },
];

export const DEFAULT_STATUS_FILTER = 'TODO';

const VALID_STATUSES = new Set(Object.keys(STATUS_LABELS));

export function parseStatusFilter(value) {
  return typeof value === 'string' && VALID_STATUSES.has(value) ? value : DEFAULT_STATUS_FILTER;
}

export function filterMine(tasks, userId) {
  if (!Array.isArray(tasks) || !userId) return [];
  return tasks.filter(
    (task) => Array.isArray(task.assignees) && task.assignees.some((a) => a.userId === userId),
  );
}

export function formatAssignees(assignees) {
  if (!Array.isArray(assignees) || assignees.length === 0) return 'Sem responsável';
  if (assignees.length === 1) return assignees[0].name;
  if (assignees.length === 2) return `${assignees[0].name}, ${assignees[1].name}`;
  return `${assignees[0].name}, ${assignees[1].name} +${assignees.length - 2}`;
}

/**
 * Aproveita a lista já carregada enquanto outra é buscada.
 * Devolve a lista a exibir ou `null` quando ela não serve e é preciso mostrar o carregando:
 * - mesmo filtro (recarga): a própria lista;
 * - outro status: não cobre o novo filtro (evita estado vazio falso).
 */
export function reuseLoadedTasks(tasks, loadedStatus, status) {
  return loadedStatus === status ? tasks : null;
}
