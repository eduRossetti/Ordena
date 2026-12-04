import { z } from 'zod';
import { prisma, type DbClient, type ExpectTrue } from 'infra/database';
import type { $Enums, Prisma } from 'infra/prisma/generated/client';
import type { AuthUser } from 'infra/token';
import { ForbiddenError, NotFoundError, ValidationError } from 'infra/errors';
import { findMembership, isValidUuid } from '@/models/group';
import type { TaskPriority, TaskResource, TaskStatus } from '@/types/api';

type _TaskStatusMatchesPrisma = ExpectTrue<
  [Exclude<$Enums.TaskStatus, 'DOING'>] extends [TaskStatus]
    ? [TaskStatus] extends [$Enums.TaskStatus]
      ? true
      : false
    : false
>;
type _TaskPriorityMatchesPrisma = ExpectTrue<
  [$Enums.TaskPriority] extends [TaskPriority]
    ? [TaskPriority] extends [$Enums.TaskPriority]
      ? true
      : false
    : false
>;

const userSummarySelect = {
  id: true,
  username: true,
  name: true,
} as const satisfies Prisma.UserSelect;

const taskSelect = {
  id: true,
  groupId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: userSummarySelect },
  assignees: {
    select: {
      assignedAt: true,
      user: { select: userSummarySelect },
    },
    orderBy: { assignedAt: 'asc' },
  },
} as const satisfies Prisma.TaskSelect;

type TaskPayload = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;

function formatTask(task: TaskPayload): TaskResource {
  return {
    id: task.id,
    groupId: task.groupId,
    title: task.title,
    description: task.description,
    // O enum do banco ainda tem `DOING` (aposentado; os dados viraram `TODO` e a API o recusa).
    // Quando ele sair do enum (etapa 2 da skill `alterar-banco`), remova este cast e o `Exclude`
    // na checagem de tipos do topo do arquivo.
    status: task.status as TaskStatus,
    priority: task.priority,
    dueDate: task.dueDate,
    createdBy: task.createdBy,
    assignees: task.assignees.map((assignee) => ({
      userId: assignee.user.id,
      username: assignee.user.username,
      name: assignee.user.name,
      assignedAt: assignee.assignedAt,
    })),
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

const statusSchema = z.enum(['TODO', 'DONE'], {
  error: 'Informe um status válido (TODO ou DONE).',
});

const prioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH'], {
  error: 'Informe uma prioridade válida (LOW, MEDIUM ou HIGH).',
});

const titleSchema = z
  .string({ error: 'Informe o título da tarefa.' })
  .trim()
  .min(1, 'Informe o título da tarefa.')
  .max(120, 'O título da tarefa deve ter no máximo 120 caracteres.');

const descriptionSchema = z
  .string({ error: 'A descrição deve ser um texto.' })
  .trim()
  .max(1000, 'A descrição deve ter no máximo 1000 caracteres.')
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

const dueDateSchema = z
  .string({ error: 'Informe uma data válida.' })
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Informe uma data válida.')
  .transform((value) => new Date(value))
  .nullable()
  .optional();

const assigneeIdsSchema = z
  .array(
    z
      .string({ error: 'Informe IDs de usuário válidos.' })
      .pipe(z.uuid('Informe IDs de usuário válidos.')),
    { error: 'Informe uma lista de responsáveis.' },
  )
  .transform((ids) => [...new Set(ids)]);

const createSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  status: statusSchema.optional(),
  priority: prioritySchema.optional(),
  dueDate: dueDateSchema,
  assigneeIds: assigneeIdsSchema.optional(),
});

const updateSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema,
    status: statusSchema.optional(),
    priority: prioritySchema.optional(),
    dueDate: dueDateSchema,
    assigneeIds: assigneeIdsSchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined ||
      data.assigneeIds !== undefined,
    { message: 'Informe ao menos um campo para atualizar.' },
  );

function taskNotFoundError(): NotFoundError {
  return new NotFoundError({
    message: 'Tarefa não encontrada.',
    action: 'Ela pode ter sido apagada ou não ser do seu grupo. Volte para a lista de tarefas.',
  });
}

async function assertAssigneesAreMembers(
  tx: DbClient,
  groupId: string,
  assigneeIds: string[],
): Promise<void> {
  if (!assigneeIds || assigneeIds.length === 0) return;

  const memberCount = await tx.groupMember.count({
    where: {
      groupId,
      userId: { in: assigneeIds },
    },
  });

  if (memberCount !== assigneeIds.length) {
    throw new ValidationError({
      message: 'Só é possível atribuir tarefas a membros do grupo.',
      action: 'Escolha apenas pessoas que participam do grupo.',
    });
  }
}

async function findAllByGroupId(
  user: AuthUser,
  groupId: string,
  { status }: { status?: string | null } = {},
): Promise<TaskResource[]> {
  await findMembership(user, groupId);

  const parsedStatus = status ? statusSchema.parse(status) : undefined;

  const tasks = await prisma.task.findMany({
    where: {
      groupId,
      ...(parsedStatus ? { status: parsedStatus } : {}),
    },
    select: taskSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  return tasks.map(formatTask);
}

async function create(user: AuthUser, groupId: string, input: unknown): Promise<TaskResource> {
  return prisma.$transaction(async (tx) => {
    await findMembership(user, groupId, tx);

    const data = createSchema.parse(input);
    const assigneeIds = data.assigneeIds ?? [];
    await assertAssigneesAreMembers(tx, groupId, assigneeIds);

    const status = data.status ?? 'TODO';
    const created = await tx.task.create({
      data: {
        groupId,
        title: data.title,
        description: data.description ?? null,
        status,
        priority: data.priority ?? 'MEDIUM',
        dueDate: data.dueDate ?? null,
        createdById: user.id,
        completedAt: status === 'DONE' ? new Date() : null,
        ...(assigneeIds.length > 0
          ? {
              assignees: {
                create: assigneeIds.map((userId) => ({ userId })),
              },
            }
          : {}),
      },
      select: taskSelect,
    });

    return formatTask(created);
  });
}

async function findOneById(user: AuthUser, groupId: string, taskId: string): Promise<TaskResource> {
  await findMembership(user, groupId);

  if (!isValidUuid(taskId)) {
    throw taskNotFoundError();
  }

  const found = await prisma.task.findFirst({
    where: { id: taskId, groupId },
    select: taskSelect,
  });

  if (!found) {
    throw taskNotFoundError();
  }

  return formatTask(found);
}

async function update(
  user: AuthUser,
  groupId: string,
  taskId: string,
  input: unknown,
): Promise<TaskResource> {
  return prisma.$transaction(async (tx) => {
    const membership = await findMembership(user, groupId, tx);

    if (!isValidUuid(taskId)) {
      throw taskNotFoundError();
    }

    const found = await tx.task.findFirst({
      where: { id: taskId, groupId },
      select: { id: true, status: true, completedAt: true, createdById: true },
    });

    if (!found) {
      throw taskNotFoundError();
    }

    const data = updateSchema.parse(input);

    const editsBeyondStatus =
      data.title !== undefined ||
      data.description !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined ||
      data.assigneeIds !== undefined;

    if (editsBeyondStatus && membership.role === 'MEMBER' && found.createdById !== user.id) {
      throw new ForbiddenError({
        message: 'Você só pode editar as tarefas que criou.',
        action: 'Peça ao autor ou a um administrador do grupo.',
      });
    }

    if (data.assigneeIds !== undefined) {
      await assertAssigneesAreMembers(tx, groupId, data.assigneeIds);
    }

    let completedAtUpdate: { completedAt?: Date | null } = {};
    if (data.status !== undefined) {
      if (data.status === 'DONE' && found.status !== 'DONE') {
        completedAtUpdate = { completedAt: new Date() };
      } else if (data.status !== 'DONE' && found.status === 'DONE') {
        completedAtUpdate = { completedAt: null };
      }
    }

    if (data.assigneeIds !== undefined) {
      await tx.taskAssignee.deleteMany({ where: { taskId: found.id } });
      if (data.assigneeIds.length > 0) {
        await tx.taskAssignee.createMany({
          data: data.assigneeIds.map((userId) => ({ taskId: found.id, userId })),
        });
      }
    }

    const updated = await tx.task.update({
      where: { id: found.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...completedAtUpdate,
      },
      select: taskSelect,
    });

    return formatTask(updated);
  });
}

async function remove(user: AuthUser, groupId: string, taskId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const membership = await findMembership(user, groupId, tx);

    if (!isValidUuid(taskId)) {
      throw taskNotFoundError();
    }

    const found = await tx.task.findFirst({
      where: { id: taskId, groupId },
      select: { id: true, createdById: true },
    });

    if (!found) {
      throw taskNotFoundError();
    }

    if (membership.role === 'MEMBER' && found.createdById !== user.id) {
      throw new ForbiddenError({
        message: 'Você só pode apagar as tarefas que criou.',
        action: 'Peça ao autor ou a um administrador do grupo.',
      });
    }

    await tx.task.delete({ where: { id: found.id } });
  });
}

const task = {
  findAllByGroupId,
  create,
  findOneById,
  update,
  remove,
};

export default task;
