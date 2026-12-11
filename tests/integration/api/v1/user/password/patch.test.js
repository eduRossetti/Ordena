import { PATCH } from '@/app/api/v1/user/password/route';
import { POST as login } from '@/app/api/v1/sessions/route';
import { POST as refresh } from '@/app/api/v1/sessions/refresh/route';
import { GET as getUser } from '@/app/api/v1/user/route';
import orchestrator from '../../../../../orchestrator';

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

function changePassword(cookie, body, { raw } = {}) {
  return PATCH(
    new Request('http://localhost/api/v1/user/password', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: raw ?? JSON.stringify(body),
    }),
    {},
  );
}

function loginWith(email, password) {
  return login(
    new Request('http://localhost/api/v1/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }),
    {},
  );
}

function refreshWith(refreshToken) {
  return refresh(
    new Request('http://localhost/api/v1/sessions/refresh', {
      method: 'POST',
      headers: { cookie: `refresh_token=${refreshToken}` },
    }),
    {},
  );
}

function currentUser(cookie) {
  return getUser(new Request('http://localhost/api/v1/user', { headers: { cookie } }), {});
}

describe('PATCH /api/v1/user/password', () => {
  test('retorna 204 e permite entrar com a nova senha (a antiga deixa de valer)', async () => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    const response = await changePassword(cookie, {
      currentPassword: user.password,
      newPassword: 'nova-senha-456',
    });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');

    expect((await loginWith(user.email, 'nova-senha-456')).status).toBe(201);
    expect((await loginWith(user.email, user.password)).status).toBe(401);
  });

  test('encerra as outras sessões e mantém a atual válida', async () => {
    const user = await orchestrator.createUser();
    const current = await orchestrator.createSession(user);
    const other = await orchestrator.createSession(user);

    const response = await changePassword(current.cookie, {
      currentPassword: user.password,
      newPassword: 'nova-senha-456',
    });
    expect(response.status).toBe(204);

    // A atual primeiro: reapresentar um refresh revogado derruba todas as sessões (reuso).
    expect((await refreshWith(current.refreshToken)).status).toBe(200);
    expect((await refreshWith(other.refreshToken)).status).toBe(401);
  });

  test('invalida na hora o access token das outras sessões, não só o refresh', async () => {
    const user = await orchestrator.createUser();
    const current = await orchestrator.createSession(user);
    const other = await orchestrator.createSession(user);
    expect((await currentUser(other.cookie)).status).toBe(200);

    const response = await changePassword(current.cookie, {
      currentPassword: user.password,
      newPassword: 'nova-senha-456',
    });
    expect(response.status).toBe(204);

    expect((await currentUser(other.cookie)).status).toBe(401);
    expect((await currentUser(current.cookie)).status).toBe(200);
  });

  test('duas trocas simultâneas com a mesma senha atual: só uma vence', async () => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    const responses = await Promise.all([
      changePassword(cookie, { currentPassword: user.password, newPassword: 'senha-do-a-456' }),
      changePassword(cookie, { currentPassword: user.password, newPassword: 'senha-do-b-456' }),
    ]);

    expect(responses.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  test('retorna 400 (não 401) com a senha atual errada', async () => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    const response = await changePassword(cookie, {
      currentPassword: 'senha-errada-999',
      newPassword: 'nova-senha-456',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      name: 'ValidationError',
      message: 'A senha atual não confere.',
      action: 'Digite a senha atual corretamente.',
      statusCode: 400,
    });
  });

  test.each([
    ['curta', 'abc123', 'A senha deve ter de 8 a 72 caracteres.'],
    ['longa', 'a'.repeat(73), 'A senha deve ter de 8 a 72 caracteres.'],
    ['igual à atual', 'senha-forte-123', 'A nova senha deve ser diferente da atual.'],
  ])('retorna 400 com nova senha %s', async (_label, newPassword, message) => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    const response = await changePassword(cookie, {
      currentPassword: user.password,
      newPassword,
    });
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(message);
  });

  test('retorna 400 sem os campos', async () => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    expect((await changePassword(cookie, {})).status).toBe(400);
    expect((await changePassword(cookie, { currentPassword: user.password })).status).toBe(400);
  });

  test('retorna 400 com JSON inválido', async () => {
    const user = await orchestrator.createUser();
    const { cookie } = await orchestrator.createSession(user);

    const response = await changePassword(cookie, null, { raw: '{oops' });
    expect(response.status).toBe(400);
  });

  test('retorna 401 sem login', async () => {
    const response = await changePassword(undefined, {
      currentPassword: 'senha-forte-123',
      newPassword: 'nova-senha-456',
    });
    expect(response.status).toBe(401);
  });

  test('métodos não registrados retornam 405', async () => {
    const { GET } = await import('@/app/api/v1/user/password/route');
    const response = await GET(new Request('http://localhost/api/v1/user/password'), {});
    expect(response.status).toBe(405);
  });
});
