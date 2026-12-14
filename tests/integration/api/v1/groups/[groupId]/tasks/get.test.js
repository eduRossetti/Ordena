import { DELETE, GET, PATCH, PUT } from '@/app/api/v1/groups/[groupId]/tasks/route';
import { prisma } from 'infra/database';
import { WEEKDAYS, today } from '@/lib/recurrence';
import orchestrator from '../../../../../../orchestrator';

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

function getTasks(groupId, { cookie, query = '' } = {}) {
  return GET(
    new Request(`http://localhost/api/v1/groups/${groupId}/tasks${query}`, {
      headers: cookie ? { cookie } : {},
    }),
    { params: Promise.resolve({ groupId }) },
  );
}

describe('GET /api/v1/groups/[groupId]/tasks', () => {
  test('retorna 200 com todas as tarefas do grupo e suporta filtro ?status=', async () => {
    const owner = await orchestrator.createUser();
    const member = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');

    const todo = await orchestrator.createTask(group, owner, { title: 'T1', status: 'TODO' });
    const done = await orchestrator.createTask(group, member, {
      title: 'T2',
      status: 'DONE',
      completedAt: new Date(),
    });

    const { cookie } = await orchestrator.createSession(member);

    const allRes = await getTasks(group.id, { cookie });
    expect(allRes.status).toBe(200);
    const all = await allRes.json();
    expect(all.map((t) => t.id).sort()).toEqual([todo.id, done.id].sort());

    const doneRes = await getTasks(group.id, { cookie, query: '?status=DONE' });
    expect(doneRes.status).toBe(200);
    const filtered = await doneRes.json();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(done.id);
  });

  test('retorna as tarefas da mais nova para a mais antiga', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(owner);

    const middle = await orchestrator.createTask(group, owner, {
      title: 'Do meio',
      createdAt: new Date('2026-01-02T12:00:00.000Z'),
    });
    const newest = await orchestrator.createTask(group, owner, {
      title: 'Mais nova',
      createdAt: new Date('2026-01-03T12:00:00.000Z'),
    });
    const oldest = await orchestrator.createTask(group, owner, {
      title: 'Mais antiga',
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    });

    const response = await getTasks(group.id, { cookie });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.map((t) => t.id)).toEqual([newest.id, middle.id, oldest.id]);
  });

  test('desempata pela id quando createdAt é igual', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(owner);

    const sameTime = new Date('2026-01-05T12:00:00.000Z');
    const lowerId = await orchestrator.createTask(group, owner, {
      id: '00000000-0000-4000-8000-000000000001',
      title: 'ID menor',
      createdAt: sameTime,
    });
    const higherId = await orchestrator.createTask(group, owner, {
      id: '00000000-0000-4000-8000-000000000002',
      title: 'ID maior',
      createdAt: sameTime,
    });

    const response = await getTasks(group.id, { cookie });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.map((t) => t.id)).toEqual([higherId.id, lowerId.id]);
  });

  test('devolve os responsáveis de cada tarefa sem expor campos sensíveis', async () => {
    const owner = await orchestrator.createUser({ name: 'Ana Silva', username: 'ana_silva' });
    const member = await orchestrator.createUser({ name: 'Bruno Souza', username: 'bruno_souza' });
    const group = await orchestrator.createGroup(owner);
    await orchestrator.addMember(group, member, 'MEMBER');
    await orchestrator.createTask(group, owner, {
      title: 'Lavar louça',
      assigneeIds: [owner.id, member.id],
    });
    const { cookie } = await orchestrator.createSession(owner);

    const response = await getTasks(group.id, { cookie });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].assignees).toHaveLength(2);
    expect(body[0].assignees).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userId: owner.id,
          username: 'ana_silva',
          name: 'Ana Silva',
          assignedAt: expect.any(String),
        }),
        expect.objectContaining({
          userId: member.id,
          username: 'bruno_souza',
          name: 'Bruno Souza',
          assignedAt: expect.any(String),
        }),
      ]),
    );
    for (const assignee of body[0].assignees) {
      expect(assignee.email).toBeUndefined();
      expect(assignee.passwordHash).toBeUndefined();
    }
  });

  test('retorna 400 quando ?status= é inválido (inclui DOING removido)', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(owner);

    const invalidRes = await getTasks(group.id, { cookie, query: '?status=INVALIDO' });
    expect(invalidRes.status).toBe(400);
    expect((await invalidRes.json()).name).toBe('ValidationError');

    const doingRes = await getTasks(group.id, { cookie, query: '?status=DOING' });
    expect(doingRes.status).toBe(400);
    expect((await doingRes.json()).name).toBe('ValidationError');
  });

  test('filtra tarefas recorrentes por dia atual em TODO/DONE e lista todas em ?recurring=true', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(owner);

    const current = today();
    const otherDays = WEEKDAYS.filter((day) => day !== current.weekday);

    const commonTodo = await orchestrator.createTask(group, owner, {
      title: 'Comum a fazer',
      status: 'TODO',
    });
    const commonDone = await orchestrator.createTask(group, owner, {
      title: 'Comum feita',
      status: 'DONE',
      completedAt: new Date(),
    });
    const recurringTodayTodo = await orchestrator.createTask(group, owner, {
      title: 'Recorrente hoje pendente',
      recurrenceDays: [current.weekday],
    });
    const recurringTodayDone = await orchestrator.createTask(group, owner, {
      title: 'Recorrente hoje feita',
      recurrenceDays: [current.weekday, otherDays[0]],
    });
    const recurringOtherDay = await orchestrator.createTask(group, owner, {
      title: 'Recorrente outro dia',
      recurrenceDays: [otherDays[0]],
    });

    await prisma.taskCompletion.create({
      data: {
        taskId: recurringTodayDone.id,
        date: new Date(`${current.date}T00:00:00.000Z`),
        completedById: owner.id,
      },
    });

    // Sem status: comuns + recorrentes de hoje (exclui recorrente de outro dia)
    const allRes = await getTasks(group.id, { cookie });
    expect(allRes.status).toBe(200);
    const allIds = (await allRes.json()).map((t) => t.id);
    expect(allIds.sort()).toEqual(
      [commonTodo.id, commonDone.id, recurringTodayTodo.id, recurringTodayDone.id].sort(),
    );

    // ?status=TODO: comum TODO + recorrente de hoje sem conclusão
    const todoRes = await getTasks(group.id, { cookie, query: '?status=TODO' });
    expect(todoRes.status).toBe(200);
    const todoBody = await todoRes.json();
    expect(todoBody.map((t) => t.id).sort()).toEqual([commonTodo.id, recurringTodayTodo.id].sort());

    // ?status=DONE: comum DONE + recorrente de hoje concluída
    const doneRes = await getTasks(group.id, { cookie, query: '?status=DONE' });
    expect(doneRes.status).toBe(200);
    const doneBody = await doneRes.json();
    expect(doneBody.map((t) => t.id).sort()).toEqual([commonDone.id, recurringTodayDone.id].sort());

    // ?recurring=true: todas as recorrentes do grupo, qualquer dia
    const recurringRes = await getTasks(group.id, { cookie, query: '?recurring=true' });
    expect(recurringRes.status).toBe(200);
    const recurringBody = await recurringRes.json();
    expect(recurringBody.map((t) => t.id).sort()).toEqual(
      [recurringTodayTodo.id, recurringTodayDone.id, recurringOtherDay.id].sort(),
    );
    const byId = Object.fromEntries(recurringBody.map((t) => [t.id, t]));
    expect(byId[recurringTodayTodo.id]).toMatchObject({ status: 'TODO', occursToday: true });
    expect(byId[recurringTodayDone.id]).toMatchObject({ status: 'DONE', occursToday: true });
    expect(byId[recurringOtherDay.id]).toMatchObject({ status: 'TODO', occursToday: false });

    // ?recurring=true&status=DONE: recorrentes concluídas hoje
    const recurringDoneRes = await getTasks(group.id, {
      cookie,
      query: '?recurring=true&status=DONE',
    });
    expect(recurringDoneRes.status).toBe(200);
    expect((await recurringDoneRes.json()).map((t) => t.id)).toEqual([recurringTodayDone.id]);
  });

  test('retorna 400 quando ?recurring= recebe valor diferente de true', async () => {
    const owner = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(owner);

    const response = await getTasks(group.id, { cookie, query: '?recurring=false' });
    expect(response.status).toBe(400);
    expect((await response.json()).name).toBe('ValidationError');
  });

  test('retorna 404 para não membro', async () => {
    const owner = await orchestrator.createUser();
    const outsider = await orchestrator.createUser();
    const group = await orchestrator.createGroup(owner);
    const { cookie } = await orchestrator.createSession(outsider);

    const response = await getTasks(group.id, { cookie });
    expect(response.status).toBe(404);
  });

  test('retorna 401 sem autenticação', async () => {
    const response = await getTasks('00000000-0000-0000-0000-000000000000');
    expect(response.status).toBe(401);
  });

  test.each([
    ['PUT', PUT],
    ['PATCH', PATCH],
    ['DELETE', DELETE],
  ])('%s retorna 405', async (method, handler) => {
    const response = await handler(
      new Request('http://localhost/api/v1/groups/x/tasks', { method }),
      { params: Promise.resolve({ groupId: 'x' }) },
    );
    expect(response.status).toBe(405);
  });
});
