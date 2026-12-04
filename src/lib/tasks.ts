import type { LabelProps } from '@primer/react';
import type { GroupRole, Task, TaskAssignee, TaskPriority, TaskStatus } from '@/types/api';

/**
 * Rótulos, variantes de apresentação e helpers puros de tarefas.
 *
 * Espelha `statusSchema` e `prioritySchema` de `src/models/task.ts` (e enums do Prisma):
 * mudou os valores lá, atualize aqui também.
 */

export const STATUS_LABELS = {
  TODO: 'A fazer',
  DONE: 'Feita',
} satisfies Record<TaskStatus, string>;

export const STATUS_VARIANTS = {
  TODO: 'secondary',
  DONE: 'success',
} satisfies Record<TaskStatus, LabelProps['variant']>;

export const PRIORITY_LABELS = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
} satisfies Record<TaskPriority, string>;

export const PRIORITY_VARIANTS = {
  LOW: 'secondary',
  MEDIUM: 'attention',
  HIGH: 'danger',
} satisfies Record<TaskPriority, LabelProps['variant']>;

export const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: TaskStatus; label: string }> = [
  { value: 'TODO', label: 'A fazer' },
  { value: 'DONE', label: 'Feitas' },
];

export const DEFAULT_STATUS_FILTER: TaskStatus = 'TODO';

const VALID_STATUSES = new Set<string>(Object.keys(STATUS_LABELS));

export function parseStatusFilter(value: string | null | undefined): TaskStatus {
  return typeof value === 'string' && VALID_STATUSES.has(value)
    ? (value as TaskStatus)
    : DEFAULT_STATUS_FILTER;
}

export function filterMine<T extends { assignees?: { userId: string }[] }>(
  tasks: T[],
  userId: string,
): T[] {
  if (!Array.isArray(tasks) || !userId) return [];
  return tasks.filter(
    (task) => Array.isArray(task.assignees) && task.assignees.some((a) => a.userId === userId),
  );
}

export function formatAssignees(
  assignees: readonly Pick<TaskAssignee, 'name'>[] | null | undefined,
): string {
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
export function reuseLoadedTasks<T>(
  tasks: T[],
  loadedStatus: TaskStatus | null,
  status: TaskStatus | null,
): T[] | null {
  return loadedStatus === status ? tasks : null;
}

const dueDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

function parseDate(iso: string | null | undefined): Date | null {
  if (typeof iso !== 'string' || !iso.trim()) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formata a data de entrega (`dueDate`), salva como meia-noite UTC no banco,
 * sempre em UTC para não recuar um dia em fusos negativos.
 */
export function formatDueDate(iso: string | null | undefined): string | null {
  const date = parseDate(iso);
  return date ? dueDateFormatter.format(date) : null;
}

/**
 * Formata data e hora (`createdAt`, `completedAt`) no fuso do aparelho.
 * `timeZone` existe para teste; na tela fica indefinido (fuso local).
 */
export function formatDateTime(
  iso: string | null | undefined,
  { timeZone }: { timeZone?: string } = {},
): string | null {
  const date = parseDate(iso);
  if (!date) return null;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  }).format(date);
}

/**
 * Indica se o usuário pode editar ou apagar a tarefa na interface:
 * OWNER e ADMIN podem sempre; MEMBER apenas quando é o autor.
 * A API continua sendo a fonte da verdade.
 */
export function canManageTask(
  task: { createdBy?: { id: string } | null } | null | undefined,
  user: { id?: string; membership?: { role?: GroupRole } | null } | null | undefined,
): boolean {
  const role = user?.membership?.role;
  if (!task || !role) return false;
  if (role === 'OWNER' || role === 'ADMIN') return true;
  return Boolean(user.id && task.createdBy?.id === user.id);
}

export type TaskFormValues = {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;
  assigneeIds: string[];
};

/**
 * Converte uma tarefa devolvida pela API para os valores controlados do TaskForm.
 * `dueDate` é lida em UTC (`toISOString().slice(0, 10)`) porque o backend salva
 * como meia-noite UTC — ler no fuso local recuaria um dia em fusos negativos.
 */
export function taskToFormValues(
  task:
    | (Omit<Partial<Task>, 'assignees'> & {
        assignees?: readonly (Pick<TaskAssignee, 'userId'> & Partial<TaskAssignee>)[] | null;
      })
    | null
    | undefined,
): TaskFormValues {
  const dueDate = parseDate(task?.dueDate);
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'MEDIUM',
    dueDate: dueDate ? dueDate.toISOString().slice(0, 10) : '',
    assigneeIds: Array.isArray(task?.assignees)
      ? task.assignees.map((assignee) => assignee.userId).filter(Boolean)
      : [],
  };
}

/** Compara duas listas de ids como conjuntos (ignora ordem e repetições). */
export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(Array.isArray(a) ? a : []);
  const right = new Set(Array.isArray(b) ? b : []);
  if (left.size !== right.size) return false;
  for (const id of left) {
    if (!right.has(id)) return false;
  }
  return true;
}
