import { DELETE, GET, PATCH, PUT } from '@/app/api/v1/groups/[groupId]/tasks/route';
import orchestrator from '../../../../../../orchestrator';

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

function getTasks(
  groupId: string,
  { cookie, query = '' }: { cookie?: string; query?: string } = {},
) {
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
    expect(all.map((t: { id: string }) => t.id).sort()).toEqual([todo.id, done.id].sort());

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
    expect(body.map((t: { id: string }) => t.id)).toEqual([newest.id, middle.id, oldest.id]);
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
    expect(body.map((t: { id: string }) => t.id)).toEqual([higherId.id, lowerId.id]);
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
