import { validateChangePassword, validateLogin, validateSignup } from '@/lib/validation/user';

const validSignup = {
  name: 'Maria Silva',
  username: 'maria_silva',
  email: 'maria@example.com',
  password: 'senha-forte-123',
};

describe('validateSignup', () => {
  test('aceita dados válidos sem erros', () => {
    const { fieldErrors, data } = validateSignup(validSignup);
    expect(fieldErrors).toEqual({});
    expect(data).toEqual(validSignup);
  });

  test('normaliza como a API: trim no nome, trim e minúsculas no username e no e-mail', () => {
    const { fieldErrors, data } = validateSignup({
      name: '  Maria Silva  ',
      username: '  Maria_Silva ',
      email: ' Maria@Example.COM ',
      password: ' senha com espaços ',
    });
    expect(fieldErrors).toEqual({});
    expect(data).toEqual({
      name: 'Maria Silva',
      username: 'maria_silva',
      email: 'maria@example.com',
      password: ' senha com espaços ',
    });
  });

  test('aponta todos os campos vazios de uma vez', () => {
    const { fieldErrors } = validateSignup({ name: '', username: '', email: '', password: '' });
    expect(fieldErrors).toEqual({
      name: 'Informe o nome.',
      username: 'Informe o username.',
      email: 'Informe o e-mail.',
      password: 'Informe a senha.',
    });
  });

  test('trata campos ausentes ou só com espaços como vazios', () => {
    const { fieldErrors } = validateSignup({ name: '   ', username: '  ' });
    expect(fieldErrors).toEqual({
      name: 'Informe o nome.',
      username: 'Informe o username.',
      email: 'Informe o e-mail.',
      password: 'Informe a senha.',
    });
  });

  test('nome com mais de 80 caracteres', () => {
    expect(validateSignup({ ...validSignup, name: 'a'.repeat(80) }).fieldErrors).toEqual({});
    expect(validateSignup({ ...validSignup, name: 'a'.repeat(81) }).fieldErrors).toEqual({
      name: 'O nome deve ter no máximo 80 caracteres.',
    });
  });

  test.each([
    ['ab', 'O username deve ter de 3 a 30 caracteres.'],
    ['a'.repeat(31), 'O username deve ter de 3 a 30 caracteres.'],
    ['maria.silva', 'O username só pode ter letras, números e _.'],
    ['maria silva', 'O username só pode ter letras, números e _.'],
    ['joão', 'O username só pode ter letras, números e _.'],
  ])('username inválido %p', (username, message) => {
    expect(validateSignup({ ...validSignup, username }).fieldErrors).toEqual({ username: message });
  });

  test.each(['abc', 'a'.repeat(30), 'user_123'])('username válido %p', (username) => {
    expect(validateSignup({ ...validSignup, username }).fieldErrors).toEqual({});
  });

  test.each(['maria', 'maria@', 'maria@example', '@example.com', 'maria @example.com'])(
    'e-mail inválido %p',
    (email) => {
      expect(validateSignup({ ...validSignup, email }).fieldErrors).toEqual({
        email: 'Informe um e-mail válido.',
      });
    },
  );

  test('senha precisa ter de 8 a 72 caracteres', () => {
    const message = 'A senha deve ter de 8 a 72 caracteres.';
    expect(validateSignup({ ...validSignup, password: '1234567' }).fieldErrors).toEqual({
      password: message,
    });
    expect(validateSignup({ ...validSignup, password: 'a'.repeat(73) }).fieldErrors).toEqual({
      password: message,
    });
    expect(validateSignup({ ...validSignup, password: '12345678' }).fieldErrors).toEqual({});
    expect(validateSignup({ ...validSignup, password: 'a'.repeat(72) }).fieldErrors).toEqual({});
  });
});

describe('validateLogin', () => {
  test('aceita e-mail e senha, com trim e minúsculas no e-mail', () => {
    const { fieldErrors, data } = validateLogin({
      identifier: ' Maria@Example.com ',
      password: 'x',
    });
    expect(fieldErrors).toEqual({});
    expect(data).toEqual({ identifier: 'maria@example.com', password: 'x' });
  });

  test('aceita username e senha, com trim e minúsculas no username', () => {
    const { fieldErrors, data } = validateLogin({ identifier: ' MARIA_1 ', password: 'x' });
    expect(fieldErrors).toEqual({});
    expect(data).toEqual({ identifier: 'maria_1', password: 'x' });
  });

  test('aponta campos vazios', () => {
    expect(validateLogin({ identifier: '', password: '' }).fieldErrors).toEqual({
      identifier: 'Informe o e-mail ou username.',
      password: 'Informe a senha.',
    });
  });

  test('e-mail inválido quando contém @', () => {
    expect(validateLogin({ identifier: 'maria@', password: 'x' }).fieldErrors).toEqual({
      identifier: 'Informe um e-mail válido.',
    });
  });

  test.each(['ma', 'maria-silva', 'a'.repeat(31)])('username inválido %p', (identifier) => {
    expect(validateLogin({ identifier, password: 'x' }).fieldErrors).toEqual({
      identifier: 'Informe um username válido.',
    });
  });

  test('senha acima de 72 caracteres', () => {
    expect(
      validateLogin({ identifier: 'maria@example.com', password: 'a'.repeat(73) }).fieldErrors,
    ).toEqual({ password: 'A senha deve ter de 8 a 72 caracteres.' });
  });
});

describe('validateChangePassword', () => {
  const valid = {
    currentPassword: 'senha-forte-123',
    newPassword: 'nova-senha-456',
    confirmPassword: 'nova-senha-456',
  };

  test('aceita dados válidos e devolve só o que a API espera', () => {
    const { fieldErrors, data } = validateChangePassword(valid);
    expect(fieldErrors).toEqual({});
    expect(data).toEqual({ currentPassword: 'senha-forte-123', newPassword: 'nova-senha-456' });
  });

  test('aponta campos vazios', () => {
    expect(validateChangePassword({}).fieldErrors).toEqual({
      currentPassword: 'Informe a senha atual.',
      newPassword: 'Informe a nova senha.',
      confirmPassword: 'Confirme a nova senha.',
    });
  });

  test('nova senha curta ou longa', () => {
    const message = 'A senha deve ter de 8 a 72 caracteres.';
    expect(
      validateChangePassword({ ...valid, newPassword: 'abc', confirmPassword: 'abc' }).fieldErrors,
    ).toEqual({ newPassword: message });
    const long = 'a'.repeat(73);
    expect(
      validateChangePassword({ ...valid, newPassword: long, confirmPassword: long }).fieldErrors,
    ).toEqual({ newPassword: message });
    const limit = 'a'.repeat(72);
    expect(
      validateChangePassword({ ...valid, newPassword: limit, confirmPassword: limit }).fieldErrors,
    ).toEqual({});
  });

  test('nova senha igual à atual', () => {
    expect(
      validateChangePassword({
        ...valid,
        newPassword: valid.currentPassword,
        confirmPassword: valid.currentPassword,
      }).fieldErrors,
    ).toEqual({ newPassword: 'A nova senha deve ser diferente da atual.' });
  });

  test('confirmação diferente da nova senha', () => {
    expect(
      validateChangePassword({ ...valid, confirmPassword: 'outra-coisa-789' }).fieldErrors,
    ).toEqual({
      confirmPassword: 'A confirmação não confere com a nova senha.',
    });
  });

  test('senha atual acima de 72 caracteres', () => {
    expect(
      validateChangePassword({ ...valid, currentPassword: 'a'.repeat(73) }).fieldErrors,
    ).toEqual({ currentPassword: 'A senha deve ter de 8 a 72 caracteres.' });
  });

  test('não apara espaços (a API também não)', () => {
    const { data } = validateChangePassword({
      currentPassword: ' atual com espaço ',
      newPassword: ' nova com espaço ',
      confirmPassword: ' nova com espaço ',
    });
    expect(data).toEqual({
      currentPassword: ' atual com espaço ',
      newPassword: ' nova com espaço ',
    });
  });
});
