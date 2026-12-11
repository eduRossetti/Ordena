import { validateInvite } from '@/lib/validation/invite';

describe('validateInvite', () => {
  test('aceita um username e normaliza como a API (trim e minúsculas)', () => {
    const { data, fieldErrors } = validateInvite({ username: '  Maria_Silva ' });
    expect(fieldErrors).toEqual({});
    expect(data).toEqual({ username: 'maria_silva' });
  });

  test('aponta username vazio ou só com espaços', () => {
    expect(validateInvite({ username: '' }).fieldErrors).toEqual({
      username: 'Informe o username.',
    });
    expect(validateInvite({ username: '   ' }).fieldErrors).toEqual({
      username: 'Informe o username.',
    });
  });

  test('trata valores ausentes ou que não são texto como vazios', () => {
    expect(validateInvite().fieldErrors).toEqual({ username: 'Informe o username.' });
    expect(validateInvite({ username: 42 }).fieldErrors).toEqual({
      username: 'Informe o username.',
    });
  });
});
