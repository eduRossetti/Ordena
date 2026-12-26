import { PATCH } from '@/app/api/v1/groups/[groupId]/tasks/[taskId]/route';
import { prisma } from 'infra/database';
import { WEEKDAYS, today } from '@/lib/recurrence';
import orchestrator from '../../../../../../../orchestrator';

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

function patchTask(groupId, taskId, body, cookie) {
  return PATCH(
    new Request(`http://localhost/api/v1/groups/${groupId}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ groupId, taskId }) },
  );
}

describe('PATCH /api/v1/groups/[groupId]/tasks/[taskId]', () => {
  test('qualquer MEMBER pode mudar apenas o status de tarefa de outro autor; DONE preenche completedAt e sair de DONE limpa', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');
    const task = await orchestrator.createTask(group, owner, { title: 'Original' });

    const { cookie } = await orchestrator.createSession(member);

    const toDone = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(toDone.status).toBe(200);
    const doneBody = await toDone.json();
    expect(doneBody.status).toBe('DONE');
    expect(doneBody.completedAt).toEqual(expect.any(String));

    // Permanecer em DONE mantém o completedAt original
    const stayDone = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(stayDone.status).toBe(200);
    expect((await stayDone.json()).completedAt).toBe(doneBody.completedAt);

    // Sair de DONE limpa completedAt
    const toTodo = await patchTask(group.id, task.id, { status: 'TODO' }, cookie);
    expect(toTodo.status).toBe(200);
    const todoBody = await toTodo.json();
    expect(todoBody.status).toBe('TODO');
    expect(todoBody.completedAt).toBeNull();
  });

  test('reabrir tarefa feita (DONE -> TODO) limpa completedAt e mantém o restante da tarefa intacto', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');

    const task = await orchestrator.createTask(group, owner, {
      title: 'Revisar contas',
      description: 'Conferir faturas do mês',
      status: 'DONE',
      completedAt: new Date('2026-12-01T12:00:00.000Z'),
      priority: 'HIGH',
      dueDate: '2026-12-05T00:00:00.000Z',
      assigneeIds: [owner.id, member.id],
    });

    expect(task.completedAt).not.toBeNull();

    const { cookie } = await orchestrator.createSession(member);
    const response = await patchTask(group.id, task.id, { status: 'TODO' }, cookie);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: task.id,
      groupId: group.id,
      title: 'Revisar contas',
      description: 'Conferir faturas do mês',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-05T00:00:00.000Z',
      completedAt: null,
      createdBy: { id: owner.id, username: owner.username, name: owner.name },
      assignees: expect.arrayContaining([
        expect.objectContaining({ userId: owner.id }),
        expect.objectContaining({ userId: member.id }),
      ]),
    });
  });

  test('retorna 400 ao tentar usar status DOING removido', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const task = await orchestrator.createTask(group, owner);
    const { cookie } = await orchestrator.createSession(owner);

    const response = await patchTask(group.id, task.id, { status: 'DOING' }, cookie);
    expect(response.status).toBe(400);
    expect((await response.json()).name).toBe('ValidationError');
  });

  test('retorna 403 quando MEMBER tenta editar outros campos (ou assignees) de tarefa de outro autor', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');
    const task = await orchestrator.createTask(group, owner);
    const { cookie } = await orchestrator.createSession(member);

    const editTitle = await patchTask(
      group.id,
      task.id,
      { status: 'DONE', title: 'Mudado' },
      cookie,
    );
    expect(editTitle.status).toBe(403);
    expect(await editTitle.json()).toMatchObject({
      name: 'ForbiddenError',
      message: 'Você só pode editar as tarefas que criou.',
      statusCode: 403,
    });

    const editAssignees = await patchTask(group.id, task.id, { assigneeIds: [member.id] }, cookie);
    expect(editAssignees.status).toBe(403);
    expect((await editAssignees.json()).message).toBe('Você só pode editar as tarefas que criou.');
  });

  test('autor (MEMBER), ADMIN e OWNER podem editar todos os campos incluindo assigneeIds', async () => {
    const owner = await orchestrator.createUser();
    const admin = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, admin, 'ADMIN');
    await orchestrator.addMember(group, member, 'MEMBER');

    const task = await orchestrator.createTask(group, member, { title: 'Inicial' });

    const memberSession = await orchestrator.createSession(member);
    const res1 = await patchTask(
      group.id,
      task.id,
      { title: 'Editada pelo autor', priority: 'HIGH', assigneeIds: [member.id] },
      memberSession.cookie,
    );
    expect(res1.status).toBe(200);
    expect(await res1.json()).toMatchObject({
      title: 'Editada pelo autor',
      priority: 'HIGH',
      assignees: [expect.objectContaining({ userId: member.id })],
    });

    const adminSession = await orchestrator.createSession(admin);
    const res2 = await patchTask(
      group.id,
      task.id,
      { description: 'Detalhe do admin', assigneeIds: [owner.id, admin.id] },
      adminSession.cookie,
    );
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.description).toBe('Detalhe do admin');
    expect(body2.assignees.map((a) => a.userId).sort()).toEqual([owner.id, admin.id].sort());

    const ownerSession = await orchestrator.createSession(owner);
    const res3 = await patchTask(group.id, task.id, { assigneeIds: [] }, ownerSession.cookie);
    expect(res3.status).toBe(200);
    expect((await res3.json()).assignees).toEqual([]);
  });

  test('autor limpa descrição, data de entrega e responsáveis mantendo status e completedAt intactos', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');

    const completedAt = new Date('2026-12-01T12:00:00.000Z');
    const task = await orchestrator.createTask(group, member, {
      title: 'Título original',
      description: 'Descrição antiga',
      status: 'DONE',
      completedAt,
      priority: 'HIGH',
      dueDate: '2026-12-05T00:00:00.000Z',
      assigneeIds: [owner.id, member.id],
    });

    const { cookie } = await orchestrator.createSession(member);
    const response = await patchTask(
      group.id,
      task.id,
      {
        title: 'Título atualizado',
        description: null,
        priority: 'LOW',
        dueDate: null,
        assigneeIds: [],
      },
      cookie,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: task.id,
      groupId: group.id,
      title: 'Título atualizado',
      description: null,
      status: 'DONE',
      priority: 'LOW',
      dueDate: null,
      completedAt: completedAt.toISOString(),
      assignees: [],
    });
  });

  test('retorna 400 quando assigneeIds inclui quem não é membro', async () => {
    const owner = await orchestrator.createUser();
    const outsider = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const task = await orchestrator.createTask(group, owner);
    const { cookie } = await orchestrator.createSession(owner);

    const response = await patchTask(group.id, task.id, { assigneeIds: [outsider.id] }, cookie);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      name: 'ValidationError',
      message: 'Só é possível atribuir tarefas a membros do grupo.',
      statusCode: 400,
    });
  });

  test('retorna 400 quando nenhum campo é enviado', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const task = await orchestrator.createTask(group, owner);
    const { cookie } = await orchestrator.createSession(owner);

    const response = await patchTask(group.id, task.id, {}, cookie);
    expect(response.status).toBe(400);
  });

  test('conclui e reabre ocorrência de hoje de tarefa recorrente sem duplicar linha em task_completions', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');

    const currentWeekday = today().weekday;
    const task = await orchestrator.createTask(group, owner, {
      title: 'Beber água',
      recurrenceDays: [currentWeekday],
    });

    const { cookie } = await orchestrator.createSession(member);

    const toDone = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(toDone.status).toBe(200);
    const doneBody = await toDone.json();
    expect(doneBody).toMatchObject({
      id: task.id,
      status: 'DONE',
      recurrenceDays: [currentWeekday],
      occursToday: true,
      completedAt: expect.any(String),
    });

    // Segunda chamada idempotente não cria segunda linha e mantém completedAt
    const stayDone = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(stayDone.status).toBe(200);
    expect((await stayDone.json()).completedAt).toBe(doneBody.completedAt);

    const completionsCount = await prisma.taskCompletion.count({ where: { taskId: task.id } });
    expect(completionsCount).toBe(1);

    // Coluna tasks.status permanece TODO e tasks.completedAt permanece null
    const rawTask = await prisma.task.findUnique({ where: { id: task.id } });
    expect(rawTask.status).toBe('TODO');
    expect(rawTask.completedAt).toBeNull();

    // Reabrir remove a conclusão de hoje
    const toTodo = await patchTask(group.id, task.id, { status: 'TODO' }, cookie);
    expect(toTodo.status).toBe(200);
    expect(await toTodo.json()).toMatchObject({
      status: 'TODO',
      completedAt: null,
      occursToday: true,
    });
    expect(await prisma.taskCompletion.count({ where: { taskId: task.id } })).toBe(0);
  });

  test('retorna 409 ao tentar concluir ou reabrir tarefa recorrente fora dos dias marcados', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const otherDay = WEEKDAYS.find((day) => day !== today().weekday);
    const task = await orchestrator.createTask(group, owner, {
      title: 'Outro dia',
      recurrenceDays: [otherDay],
    });
    const { cookie } = await orchestrator.createSession(owner);

    const response = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      name: 'ConflictError',
      message: 'Esta tarefa não acontece hoje.',
      action: 'Ela pode ser concluída nos dias em que se repete.',
      statusCode: 409,
    });
  });

  test('retorna 403 quando MEMBER não autor tenta alterar recurrenceDays, mas permite concluir', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');

    const currentWeekday = today().weekday;
    const task = await orchestrator.createTask(group, owner, {
      title: 'Recorrente do owner',
      recurrenceDays: [currentWeekday],
    });
    const { cookie } = await orchestrator.createSession(member);

    const editDays = await patchTask(group.id, task.id, { recurrenceDays: ['MON', 'FRI'] }, cookie);
    expect(editDays.status).toBe(403);
    expect((await editDays.json()).message).toBe('Você só pode editar as tarefas que criou.');

    const complete = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect(complete.status).toBe(200);
    expect((await complete.json()).status).toBe('DONE');
  });

  test('converte tarefa comum em recorrente e vice-versa, validando conflito com dueDate no estado final', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const currentWeekday = today().weekday;
    const task = await orchestrator.createTask(group, owner, {
      title: 'Comum feita',
      status: 'DONE',
      completedAt: new Date('2026-12-01T12:00:00.000Z'),
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
    });
    const { cookie } = await orchestrator.createSession(owner);

    // Tentar ligar recorrência mantendo dueDate -> 400
    const conflictDueDate = await patchTask(
      group.id,
      task.id,
      { recurrenceDays: [currentWeekday] },
      cookie,
    );
    expect(conflictDueDate.status).toBe(400);
    expect(await conflictDueDate.json()).toMatchObject({
      name: 'ValidationError',
      message: 'Tarefa recorrente não tem data de entrega.',
      action: 'Remova a data ou desmarque a repetição.',
      statusCode: 400,
    });

    // Limpar dueDate junto ao ligar recorrência -> vira recorrente TODO sem completedAt
    const toRecurring = await patchTask(
      group.id,
      task.id,
      { recurrenceDays: [currentWeekday], dueDate: null },
      cookie,
    );
    expect(toRecurring.status).toBe(200);
    expect(await toRecurring.json()).toMatchObject({
      status: 'TODO',
      completedAt: null,
      dueDate: null,
      recurrenceDays: [currentWeekday],
      occursToday: true,
    });

    // Concluir hoje e semear uma conclusão antiga para gerar histórico
    await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    await prisma.taskCompletion.create({
      data: { taskId: task.id, date: new Date('2026-01-05T00:00:00.000Z') },
    });
    expect(await prisma.taskCompletion.count({ where: { taskId: task.id } })).toBe(2);

    // Tentar colocar dueDate em tarefa recorrente -> 400
    const addDueDate = await patchTask(group.id, task.id, { dueDate: '2026-12-25' }, cookie);
    expect(addDueDate.status).toBe(400);

    // Desligar recorrência -> volta a comum TODO, apaga só a conclusão de hoje e preserva o histórico
    const toCommon = await patchTask(group.id, task.id, { recurrenceDays: [] }, cookie);
    expect(toCommon.status).toBe(200);
    expect(await toCommon.json()).toMatchObject({
      status: 'TODO',
      completedAt: null,
      recurrenceDays: [],
      occursToday: null,
    });
    const remaining = await prisma.taskCompletion.findMany({ where: { taskId: task.id } });
    expect(remaining.map((item) => item.date.toISOString())).toEqual(['2026-01-05T00:00:00.000Z']);

    // Religar no mesmo dia não ressuscita a conclusão de hoje
    const backToRecurring = await patchTask(
      group.id,
      task.id,
      { recurrenceDays: [currentWeekday] },
      cookie,
    );
    expect(await backToRecurring.json()).toMatchObject({ status: 'TODO', completedAt: null });
  });

  test('tirar hoje dos dias apaga a conclusão de hoje; recolocar hoje volta como TODO', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const currentWeekday = today().weekday;
    const otherDay = WEEKDAYS.find((day) => day !== currentWeekday);
    const task = await orchestrator.createTask(group, owner, {
      title: 'Troca de dias',
      recurrenceDays: [currentWeekday],
    });
    const { cookie } = await orchestrator.createSession(owner);

    const done = await patchTask(group.id, task.id, { status: 'DONE' }, cookie);
    expect((await done.json()).status).toBe('DONE');

    const withoutToday = await patchTask(group.id, task.id, { recurrenceDays: [otherDay] }, cookie);
    expect(withoutToday.status).toBe(200);
    expect(await prisma.taskCompletion.count({ where: { taskId: task.id } })).toBe(0);

    const withToday = await patchTask(
      group.id,
      task.id,
      { recurrenceDays: [currentWeekday, otherDay] },
      cookie,
    );
    expect(withToday.status).toBe(200);
    expect(await withToday.json()).toMatchObject({
      status: 'TODO',
      completedAt: null,
      occursToday: true,
    });
  });

  test('concluir hoje ao mesmo tempo por duas pessoas não falha nem duplica', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');
    const { cookie: ownerCookie } = await orchestrator.createSession(owner);
    const { cookie: memberCookie } = await orchestrator.createSession(member);

    // A colisão depende do tempo de cada requisição: uma tentativa só passaria por sorte.
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const task = await orchestrator.createTask(group, owner, {
        title: `Concorrente ${attempt}`,
        recurrenceDays: [today().weekday],
      });

      const responses = await Promise.all([
        patchTask(group.id, task.id, { status: 'DONE' }, ownerCookie),
        patchTask(group.id, task.id, { status: 'DONE' }, memberCookie),
      ]);
      expect(responses.map((response) => response.status)).toEqual([200, 200]);
      expect(await prisma.taskCompletion.count({ where: { taskId: task.id } })).toBe(1);
    }
  });

  test('aplica recurrenceDays antes de avaliar status quando ambos vêm no mesmo PATCH', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const currentWeekday = today().weekday;
    const otherDay = WEEKDAYS.find((day) => day !== currentWeekday);
    const task = await orchestrator.createTask(group, owner, {
      title: 'Ajuste combinado',
      recurrenceDays: [otherDay],
    });
    const { cookie } = await orchestrator.createSession(owner);

    const response = await patchTask(
      group.id,
      task.id,
      { recurrenceDays: [currentWeekday], status: 'DONE' },
      cookie,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      recurrenceDays: [currentWeekday],
      occursToday: true,
      status: 'DONE',
      completedAt: expect.any(String),
    });
  });

  test('retorna 404 para tarefa inexistente ou não membro', async () => {
    const owner = await orchestrator.createUser();
    const outsider = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const task = await orchestrator.createTask(group, owner);

    const ownerSession = await orchestrator.createSession(owner);
    const missing = await patchTask(
      group.id,
      '00000000-0000-0000-0000-000000000000',
      { title: 'X' },
      ownerSession.cookie,
    );
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      name: 'NotFoundError',
      message: 'Tarefa não encontrada.',
      action: 'Ela pode ter sido apagada ou não ser do seu grupo. Volte para a lista de tarefas.',
      statusCode: 404,
    });

    const outsiderSession = await orchestrator.createSession(outsider);
    const notMember = await patchTask(
      group.id,
      task.id,
      { status: 'DONE' },
      outsiderSession.cookie,
    );
    expect(notMember.status).toBe(404);
  });

  test('retorna 401 sem autenticação', async () => {
    const response = await patchTask(
      '00000000-0000-0000-0000-000000000000',
      '00000000-0000-0000-0000-000000000001',
      { status: 'DONE' },
    );
    expect(response.status).toBe(401);
  });
});
