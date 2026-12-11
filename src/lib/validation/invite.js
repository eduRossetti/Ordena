/**
 * Validação no navegador do formulário de convite.
 *
 * Espelha `createSchema` (src/models/invite.js): mudou uma regra ou mensagem lá, mude aqui
 * também. Se o username não existir, quem responde é a API (404).
 */

/** Devolve `data` já normalizado (como a API normaliza) e `fieldErrors` ({} se válido). */
export function validateInvite(values = {}) {
  const username = typeof values.username === 'string' ? values.username.trim().toLowerCase() : '';
  const fieldErrors = username ? {} : { username: 'Informe o username.' };
  return { data: { username }, fieldErrors };
}
