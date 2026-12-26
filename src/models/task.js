import { z } from 'zod';
import { prisma } from 'infra/database';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from 'infra/errors';
import { WEEKDAYS, sortWeekdays, today } from '@/lib/recurrence';
import { findMembership, isValidUuid } from '@/models/group';

const userSummarySelect = {
  id: true,
  username: true,
  name: true,
};

function toUtcDate(dateString) {
  return new Date(`${dateString}T00:00:00.000Z`);
}

function taskSelect(currentToday) {
  return {
    id: true,
    groupId: true,
    title: true,
    description: true,
    status: true,
    priority: true,
    dueDate: true,
    recurrenceDays: true,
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
    completions: {
      where: { date: toUtcDate(currentToday.date) },
      select: { completedAt: true },
    },
  };
}

// Na tarefa recorrente, `tasks.status` e `tasks.completedAt` ficam sempre TODO/null;
// o estado real da ocorrência de hoje vem de `task_completions`.
function formatTask(task, currentToday) {
  const recurrenceDays = sortWeekdays(task.recurrenceDays);
  const isRecurring = recurrenceDays.length > 0;
  const occursToday = isRecurring ? recurrenceDays.includes(currentToday.weekday) : null;
  const todayCompletion = isRecurring && occursToday ? (task.completions?.[0] ?? null) : null;

  return {
    id: task.id,
    groupId: task.groupId,
    title: task.title,
    description: task.description,
    status: isRecurring ? (todayCompletion ? 'DONE' : 'TODO') : task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    recurrenceDays,
    occursToday,
    createdBy: task.createdBy,
    assignees: task.assignees.map((assignee) => ({
      userId: assignee.user.id,
      username: assignee.user.username,
      name: assignee.user.name,
      assignedAt: assignee.assignedAt,
    })),
    completedAt: isRecurring ? (todayCompletion?.completedAt ?? null) : task.completedAt,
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

const weekdaySchema = z.enum(WEEKDAYS, {
  error: 'Informe dias da semana válidos (MON, TUE, WED, THU, FRI, SAT ou SUN).',
});

const recurrenceDaysSchema = z
  .array(weekdaySchema, {
    error: 'Informe dias da semana válidos (MON, TUE, WED, THU, FRI, SAT ou SUN).',
  })
  .transform((days) => sortWeekdays(days));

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
  recurrenceDays: recurrenceDaysSchema.optional(),
  assigneeIds: assigneeIdsSchema.optional(),
});

const updateSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema,
    status: statusSchema.optional(),
    priority: prioritySchema.optional(),
    dueDate: dueDateSchema,
    recurrenceDays: recurrenceDaysSchema.optional(),
    assigneeIds: assigneeIdsSchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined ||
      data.recurrenceDays !== undefined ||
      data.assigneeIds !== undefined,
    { message: 'Informe ao menos um campo para atualizar.' },
  );

function taskNotFoundError() {
  return new NotFoundError({
    message: 'Tarefa não encontrada.',
    action: 'Ela pode ter sido apagada ou não ser do seu grupo. Volte para a lista de tarefas.',
  });
}

function recurringDueDateError() {
  return new ValidationError({
    message: 'Tarefa recorrente não tem data de entrega.',
    action: 'Remova a data ou desmarque a repetição.',
  });
}

async function assertAssigneesAreMembers(tx, groupId, assigneeIds) {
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

async function setTodayCompletion(tx, taskId, user, currentToday, status) {
  const date = toUtcDate(currentToday.date);
  if (status === 'DONE') {
    // `ON CONFLICT DO NOTHING`: se outra requisição concluiu primeiro, vale a dela. Um `upsert`
    // com `update` vazio lê antes de inserir, e duas conclusões simultâneas davam 500.
    await tx.taskCompletion.createMany({
      data: [{ taskId, date, completedById: user.id }],
      skipDuplicates: true,
    });
  } else {
    await tx.taskCompletion.deleteMany({ where: { taskId, date } });
  }
}

async function findAllByGroupId(user, groupId, { status, recurring } = {}) {
  await findMembership(user, groupId);

  const parsedStatus = status ? statusSchema.parse(status) : undefined;

  if (recurring !== undefined && recurring !== 'true') {
    throw new ValidationError({
      message: 'Informe um valor válido para o filtro recurring (true).',
      action: 'Use recurring=true ou remova o parâmetro.',
    });
  }

  const onlyRecurring = recurring === 'true';
  const currentToday = today();

  const where = onlyRecurring
    ? {
        groupId,
        recurrenceDays: { isEmpty: false },
      }
    : {
        groupId,
        OR: [
          {
            recurrenceDays: { isEmpty: true },
            ...(parsedStatus ? { status: parsedStatus } : {}),
          },
          {
            recurrenceDays: { has: currentToday.weekday },
          },
        ],
      };

  const tasks = await prisma.task.findMany({
    where,
    select: taskSelect(currentToday),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  const formatted = tasks.map((item) => formatTask(item, currentToday));
  return parsedStatus ? formatted.filter((item) => item.status === parsedStatus) : formatted;
}

async function create(user, groupId, input) {
  return prisma.$transaction(async (tx) => {
    await findMembership(user, groupId, tx);

    const data = createSchema.parse(input);
    const recurrenceDays = data.recurrenceDays ?? [];
    const isRecurring = recurrenceDays.length > 0;

    if (isRecurring && data.dueDate) {
      throw recurringDueDateError();
    }

    if (isRecurring && data.status !== undefined) {
      throw new ValidationError({
        message: 'Crie a tarefa recorrente e marque como feita depois.',
        action: 'Remova o campo status ao criar uma tarefa recorrente.',
      });
    }

    const assigneeIds = data.assigneeIds ?? [];
    await assertAssigneesAreMembers(tx, groupId, assigneeIds);

    const currentToday = today();
    const status = data.status ?? 'TODO';
    const created = await tx.task.create({
      data: {
        groupId,
        title: data.title,
        description: data.description ?? null,
        status,
        priority: data.priority ?? 'MEDIUM',
        dueDate: data.dueDate ?? null,
        recurrenceDays,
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
      select: taskSelect(currentToday),
    });

    return formatTask(created, currentToday);
  });
}

async function findOneById(user, groupId, taskId) {
  await findMembership(user, groupId);

  if (!isValidUuid(taskId)) {
    throw taskNotFoundError();
  }

  const currentToday = today();
  const found = await prisma.task.findFirst({
    where: { id: taskId, groupId },
    select: taskSelect(currentToday),
  });

  if (!found) {
    throw taskNotFoundError();
  }

  return formatTask(found, currentToday);
}

async function update(user, groupId, taskId, input) {
  return prisma.$transaction(async (tx) => {
    const membership = await findMembership(user, groupId, tx);

    if (!isValidUuid(taskId)) {
      throw taskNotFoundError();
    }

    const found = await tx.task.findFirst({
      where: { id: taskId, groupId },
      select: {
        id: true,
        status: true,
        completedAt: true,
        dueDate: true,
        recurrenceDays: true,
        createdById: true,
      },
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
      data.recurrenceDays !== undefined ||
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

    const wasRecurring = found.recurrenceDays.length > 0;
    const finalRecurrenceDays =
      data.recurrenceDays !== undefined ? data.recurrenceDays : found.recurrenceDays;
    const isRecurring = finalRecurrenceDays.length > 0;
    const finalDueDate = data.dueDate !== undefined ? data.dueDate : found.dueDate;

    if (isRecurring && finalDueDate !== null) {
      throw recurringDueDateError();
    }

    const currentToday = today();
    let statusUpdate = {};

    if (isRecurring) {
      if (data.status !== undefined) {
        if (!finalRecurrenceDays.includes(currentToday.weekday)) {
          throw new ConflictError({
            message: 'Esta tarefa não acontece hoje.',
            action: 'Ela pode ser concluída nos dias em que se repete.',
          });
        }
        await setTodayCompletion(tx, found.id, user, currentToday, data.status);
      }
      if (!wasRecurring) {
        statusUpdate = { status: 'TODO', completedAt: null };
      }
    }

    // Hoje deixou de ser dia da tarefa (dias trocados ou recorrência desligada): a conclusão de
    // hoje sai, senão voltaria como DONE se hoje fosse recolocado. Dias anteriores ficam no histórico.
    const occurredToday = wasRecurring && found.recurrenceDays.includes(currentToday.weekday);
    const occursToday = isRecurring && finalRecurrenceDays.includes(currentToday.weekday);
    if (occurredToday && !occursToday) {
      await setTodayCompletion(tx, found.id, user, currentToday, 'TODO');
    }

    if (!isRecurring && data.status !== undefined) {
      const previousStatus = wasRecurring ? 'TODO' : found.status;
      statusUpdate = { status: data.status };
      if (data.status === 'DONE' && previousStatus !== 'DONE') {
        statusUpdate.completedAt = new Date();
      } else if (data.status !== 'DONE' && previousStatus === 'DONE') {
        statusUpdate.completedAt = null;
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
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.recurrenceDays !== undefined ? { recurrenceDays: data.recurrenceDays } : {}),
        ...statusUpdate,
      },
      select: taskSelect(currentToday),
    });

    return formatTask(updated, currentToday);
  });
}

async function remove(user, groupId, taskId) {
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
