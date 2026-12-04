import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { UnauthorizedError } from 'infra/errors';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

const ISSUER = 'ordena';
const AUDIENCE = 'ordena';

export type AuthUser = {
  id: string;
  username: string;
  name: string;
  sessionId: string;
};

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
};

// Lido sob demanda (não na carga do módulo) para não quebrar o `next build` sem .env.
function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET ausente ou com menos de 32 caracteres.');
  }
  return new TextEncoder().encode(secret);
}

/** JWT de acesso: só identidade. Papéis de grupo são checados no banco pelos models. */
export async function signAccessToken({
  id,
  username,
  name,
  sessionId,
}: AuthUser): Promise<string> {
  return new SignJWT({ username, name, sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyAccessToken(token: string): Promise<AuthUser> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.name !== 'string' ||
      typeof payload.sid !== 'string'
    ) {
      throw new Error('Payload de token incompleto.');
    }
    return {
      id: payload.sub,
      username: payload.username,
      name: payload.name,
      sessionId: payload.sid,
    };
  } catch (error) {
    throw new UnauthorizedError({
      message: 'Sessão inválida ou expirada.',
      action: 'Faça novamente o login para continuar.',
      cause: error,
    });
  }
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
