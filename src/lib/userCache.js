/**
 * Cache do usuário atual (`GET /api/v1/user`) no `localStorage`, para as telas abrirem sem
 * esperar o `/user` (stale-while-revalidate no `UserProvider`). Guarda só os campos públicos,
 * nunca tokens. Limpe no logout, no login, no cadastro e em 401.
 *
 * Nunca lança: sem `localStorage` (servidor, modo privado), com JSON inválido, versão diferente
 * ou formato inesperado, ler devolve `null` e gravar/limpar não fazem nada.
 */

const KEY = 'ordena:user';
// Suba a VERSION sempre que o formato da resposta de `GET /user` mudar (campo novo, renomeado
// ou removido) e atualize `pickPublic`: caches de versões antigas são descartados em vez de
// chegarem incompletos às telas.
const VERSION = 2;
// Passado esse tempo sem o `/user` regravar, o cache é descartado (a sessão pode ter expirado,
// a conta pode ter mudado). O refresh token dura 30 dias; aqui é só uma otimização de abertura.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isString = (value) => typeof value === 'string';

function isMembership(value) {
  return (
    value === null ||
    (typeof value === 'object' &&
      isString(value.groupId) &&
      isString(value.groupName) &&
      isString(value.role))
  );
}

// Valida tudo que as telas leem (nome vira iniciais, `groupId` vira busca...). Um cache sem algum
// desses campos derrubaria a renderização antes de o `/user` poder corrigi-lo; por isso, na
// dúvida, devolve `null` e o app carrega do jeito normal.
function pickPublic(user) {
  if (!user || typeof user !== 'object') return null;
  const { id, username, name, email, createdAt, updatedAt, membership = null } = user;
  if (![id, username, name, email].every(isString)) return null;
  if (!isMembership(membership)) return null;
  return { id, username, name, email, createdAt, updatedAt, membership };
}

// Último valor lido: o mesmo texto gravado devolve o mesmo objeto (o `useSyncExternalStore` do
// `UserProvider` exige um snapshot estável, senão renderiza em loop).
let lastRaw = null;
let lastUser = null;
let lastSavedAt = 0;

function parse(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== VERSION || typeof parsed.savedAt !== 'number') return null;
    const user = pickPublic(parsed.user);
    return user ? { user, savedAt: parsed.savedAt } : null;
  } catch {
    return null;
  }
}

export function readCachedUser() {
  let raw;
  try {
    raw = storage()?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;
  if (raw !== lastRaw) {
    const parsed = parse(raw);
    lastRaw = raw;
    lastUser = parsed?.user ?? null;
    lastSavedAt = parsed?.savedAt ?? 0;
  }
  return Date.now() - lastSavedAt > MAX_AGE_MS ? null : lastUser;
}

/**
 * Avisa quando OUTRA aba grava ou limpa o cache (evento `storage`, que não dispara na aba que
 * escreveu). Chama `listener(usuário | null)`; devolve a função que cancela. Serve para a aba
 * perceber que outra conta entrou no mesmo navegador.
 */
export function onCachedUserChange(listener) {
  if (typeof globalThis.addEventListener !== 'function') return () => {};
  const handler = (event) => {
    if (event.key === KEY) listener(readCachedUser());
  };
  globalThis.addEventListener('storage', handler);
  return () => globalThis.removeEventListener?.('storage', handler);
}

export function writeCachedUser(user) {
  const data = pickPublic(user);
  if (!data) return;
  try {
    storage()?.setItem(KEY, JSON.stringify({ v: VERSION, savedAt: Date.now(), user: data }));
  } catch {
    // Cota estourada ou armazenamento bloqueado: o cache é só otimização.
  }
}

export function clearCachedUser() {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Armazenamento bloqueado: não há o que limpar.
  }
}
