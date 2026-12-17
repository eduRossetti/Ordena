import { decodeJwt } from 'jose';
import { POST } from '@/app/api/v1/sessions/route';
import { prisma } from 'infra/database';
import orchestrator from '../../../../orchestrator';

beforeEach(async () => {
  await orchestrator.clearDatabase();
});

function login(body) {
  return POST(
    new Request('http://localhost/api/v1/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    {},
  );
}

function cookiesOf(response) {
  return Object.fromEntries(
    response.headers.getSetCookie().map((line) => [line.split('=')[0], line]),
  );
}

function expectSessionResponse(body, user, response) {
  expect(body).toEqual({
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    },
    expiresAt: expect.any(String),
  });
  expect(JSON.stringify(body)).not.toMatch(/token|passwordHash/i);

  const cookies = cookiesOf(response);
  expect(cookies.access_token).toMatch(/HttpOnly/i);
  expect(cookies.access_token).toMatch(/SameSite=lax/i);
  expect(cookies.access_token).toMatch(/Path=\/;/i);
  expect(cookies.access_token).toMatch(/Max-Age=900/);
  expect(cookies.refresh_token).toMatch(/HttpOnly/i);
  expect(cookies.refresh_token).toMatch(/Path=\/api\/v1\/sessions/i);
  expect(cookies.refresh_token).toMatch(/Max-Age=2592000/);
}

describe('POST /api/v1/sessions', () => {
  test('autentica por e-mail (via identifier) e entrega access e refresh em cookies httpOnly', async () => {
    const user = await orchestrator.createUser();
    const response = await login({ identifier: user.email, password: user.password });
    expect(response.status).toBe(201);
    expectSessionResponse(await response.json(), user, response);
  });

  test('autentica por username e entrega o mesmo corpo e cookies do login por e-mail', async () => {
    const user = await orchestrator.createUser();
    const response = await login({ identifier: user.username, password: user.password });
    expect(response.status).toBe(201);
    expectSessionResponse(await response.json(), user, response);
  });

  test('normaliza username com espaços e maiúsculas', async () => {
    const user = await orchestrator.createUser();
    const response = await login({
      identifier: ` ${user.username.toUpperCase()} `,
      password: user.password,
    });
    expect(response.status).toBe(201);
  });

  test('aceita alias legado email por compatibilidade', async () => {
    const user = await orchestrator.createUser();
    const response = await login({ email: user.email, password: user.password });
    expect(response.status).toBe(201);
  });

  test('dá precedência a identifier quando email também é enviado', async () => {
    const user = await orchestrator.createUser();
    const response = await login({
      identifier: user.username,
      email: 'outro@example.com',
      password: user.password,
    });
    expect(response.status).toBe(201);
  });

  test('JWT leva só identidade, sem dados sensíveis nem papéis', async () => {
    const user = await orchestrator.createUser();
    const response = await login({ identifier: user.email, password: user.password });
    const token = cookiesOf(response).access_token.split(';')[0].split('=')[1];

    const payload = decodeJwt(token);
    expect(payload).toEqual({
      sub: user.id,
      username: user.username,
      name: user.name,
      sid: expect.any(String),
      iss: 'ordena',
      aud: 'ordena',
      iat: expect.any(Number),
      exp: expect.any(Number),
    });
    expect(payload.exp - payload.iat).toBe(900);
  });

  test('grava só o hash do refresh token', async () => {
    const user = await orchestrator.createUser();
    const response = await login({ identifier: user.email, password: user.password });
    const refresh = cookiesOf(response).refresh_token.split(';')[0].split('=')[1];

    const sessions = await prisma.session.findMany({ where: { userId: user.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].tokenHash).not.toBe(refresh);
    expect(sessions[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sessions[0].revokedAt).toBeNull();
  });

  test('aceita e-mail com maiúsculas', async () => {
    const user = await orchestrator.createUser();
    const response = await login({
      identifier: user.email.toUpperCase(),
      password: user.password,
    });
    expect(response.status).toBe(201);
  });

  test('retorna 401 genérico com senha errada e com e-mail inexistente', async () => {
    const user = await orchestrator.createUser();
    const wrongPassword = await login({ identifier: user.email, password: 'senha-errada-123' });
    const unknownEmail = await login({
      identifier: 'ninguem@example.com',
      password: 'senha-errada-123',
    });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    const expected = {
      name: 'UnauthorizedError',
      message: 'Dados de autenticação não conferem.',
      action: 'Verifique o e-mail ou username e a senha enviados.',
      statusCode: 401,
    };
    expect(await wrongPassword.json()).toEqual(expected);
    expect(await unknownEmail.json()).toEqual(expected);
    expect(wrongPassword.headers.getSetCookie()).toHaveLength(0);
  });

  test('retorna 401 genérico com username inexistente e username certo com senha errada', async () => {
    const user = await orchestrator.createUser();
    const wrongPassword = await login({ identifier: user.username, password: 'senha-errada-123' });
    const unknownUsername = await login({
      identifier: 'usuario_inexistente',
      password: 'senha-errada-123',
    });

    expect(wrongPassword.status).toBe(401);
    expect(unknownUsername.status).toBe(401);
    const expected = {
      name: 'UnauthorizedError',
      message: 'Dados de autenticação não conferem.',
      action: 'Verifique o e-mail ou username e a senha enviados.',
      statusCode: 401,
    };
    expect(await wrongPassword.json()).toEqual(expected);
    expect(await unknownUsername.json()).toEqual(expected);
    expect(wrongPassword.headers.getSetCookie()).toHaveLength(0);
    expect(unknownUsername.headers.getSetCookie()).toHaveLength(0);
  });

  test('retorna 401 (não 400) para formato estranho de identifier', async () => {
    const response = await login({ identifier: 'nao-e-email', password: 'x' });
    expect(response.status).toBe(401);
    expect((await response.json()).name).toBe('UnauthorizedError');
  });

  test.each([
    ['vazio', { identifier: '', password: 'x' }],
    ['ausente', { password: 'x' }],
    ['tipo inválido', { identifier: 123, password: 'x' }],
  ])('retorna 400 quando identifier é %s', async (_, payload) => {
    const response = await login(payload);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.name).toBe('ValidationError');
    expect(body.message).toBe('Informe o e-mail ou username.');
  });
});
