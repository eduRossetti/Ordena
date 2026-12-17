/**
 * Validação no navegador dos formulários de cadastro, login e troca de senha.
 *
 * Espelha `createSchema` e `changePasswordSchema` (src/models/user.js) e `loginSchema`
 * (src/models/session.js): mudou uma regra ou mensagem lá, mude aqui também. No login, o
 * front é mais estrito de propósito (valida o formato de e-mail ou username antes de enviar,
 * enquanto a API trata formato inválido como 401 genérico). A API continua sendo quem decide;
 * isto só antecipa o erro para mostrá-lo no campo.
 */

// Mesmo padrão do `z.email()` do Zod 4, para cliente e API concordarem.
const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
const USERNAME_PATTERN = /^[a-z0-9_]+$/;

const PASSWORD_LENGTH_MESSAGE = 'A senha deve ter de 8 a 72 caracteres.';
const USERNAME_LENGTH_MESSAGE = 'O username deve ter de 3 a 30 caracteres.';

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function normalizeEmail(value) {
  return asString(value).trim().toLowerCase();
}

function emailError(email) {
  if (!email) return 'Informe o e-mail.';
  if (!EMAIL_PATTERN.test(email)) return 'Informe um e-mail válido.';
  return undefined;
}

function nameError(name) {
  if (!name) return 'Informe o nome.';
  if (name.length > 80) return 'O nome deve ter no máximo 80 caracteres.';
  return undefined;
}

function usernameError(username) {
  if (!username) return 'Informe o username.';
  if (username.length < 3 || username.length > 30) return USERNAME_LENGTH_MESSAGE;
  if (!USERNAME_PATTERN.test(username)) return 'O username só pode ter letras, números e _.';
  return undefined;
}

function newPasswordError(password) {
  if (!password) return 'Informe a senha.';
  if (password.length < 8 || password.length > 72) return PASSWORD_LENGTH_MESSAGE;
  return undefined;
}

function currentPasswordError(password) {
  if (!password) return 'Informe a senha.';
  if (password.length > 72) return PASSWORD_LENGTH_MESSAGE;
  return undefined;
}

// Monta `{ campo: mensagem }` só com os campos que têm erro.
function collectErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/** Devolve `data` já normalizado (como a API normaliza) e `fieldErrors` ({} se válido). */
export function validateSignup(values = {}) {
  const data = {
    name: asString(values.name).trim(),
    username: asString(values.username).trim().toLowerCase(),
    email: normalizeEmail(values.email),
    password: asString(values.password),
  };

  const fieldErrors = collectErrors({
    name: nameError(data.name),
    username: usernameError(data.username),
    email: emailError(data.email),
    password: newPasswordError(data.password),
  });

  return { data, fieldErrors };
}

function identifierError(identifier) {
  if (!identifier) return 'Informe o e-mail ou username.';
  if (identifier.includes('@')) {
    return EMAIL_PATTERN.test(identifier) ? undefined : 'Informe um e-mail válido.';
  }
  if (identifier.length < 3 || identifier.length > 30 || !USERNAME_PATTERN.test(identifier)) {
    return 'Informe um username válido.';
  }
  return undefined;
}

export function validateLogin(values = {}) {
  const data = {
    identifier: asString(values.identifier).trim().toLowerCase(),
    password: asString(values.password),
  };

  const fieldErrors = collectErrors({
    identifier: identifierError(data.identifier),
    password: currentPasswordError(data.password),
  });

  return { data, fieldErrors };
}

/**
 * Troca de senha. `confirmPassword` só existe no formulário (não vai para a API); a regra
 * "diferente da atual" espelha `changePassword` em src/models/user.js.
 */
export function validateChangePassword(values = {}) {
  const currentPassword = asString(values.currentPassword);
  const newPassword = asString(values.newPassword);
  const confirmPassword = asString(values.confirmPassword);

  let newError;
  if (!newPassword) newError = 'Informe a nova senha.';
  else if (newPassword.length < 8 || newPassword.length > 72) newError = PASSWORD_LENGTH_MESSAGE;
  else if (newPassword === currentPassword) newError = 'A nova senha deve ser diferente da atual.';

  let confirmError;
  if (!confirmPassword) confirmError = 'Confirme a nova senha.';
  else if (confirmPassword !== newPassword) {
    confirmError = 'A confirmação não confere com a nova senha.';
  }

  const fieldErrors = collectErrors({
    currentPassword: !currentPassword
      ? 'Informe a senha atual.'
      : currentPassword.length > 72
        ? PASSWORD_LENGTH_MESSAGE
        : undefined,
    newPassword: newError,
    confirmPassword: confirmError,
  });

  return { data: { currentPassword, newPassword }, fieldErrors };
}
