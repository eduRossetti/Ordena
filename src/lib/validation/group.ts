/**
 * Validação no navegador do formulário de criação de grupo.
 *
 * Espelha `createSchema` (src/models/group.ts): mudou uma regra ou mensagem lá,
 * mude aqui também. A API continua sendo quem decide; isto só antecipa o erro
 * para mostrá-lo no campo.
 */

export const GROUP_NAME_MAX_LENGTH = 50;
export const GROUP_DESCRIPTION_MAX_LENGTH = 500;

export type GroupField = 'name' | 'description';
export type FieldErrors<K extends string> = Partial<Record<K, string>>;
export type ValidationResult<D, K extends string> = {
  data: D;
  fieldErrors: FieldErrors<K>;
};

export type CreateGroupData = {
  name: string;
  description: string | null;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function nameError(name: string): string | undefined {
  if (!name) return 'Informe o nome do grupo.';
  if (name.length > GROUP_NAME_MAX_LENGTH) {
    return `O nome do grupo deve ter no máximo ${GROUP_NAME_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function descriptionError(description: string | null): string | undefined {
  if (description && description.length > GROUP_DESCRIPTION_MAX_LENGTH) {
    return `A descrição deve ter no máximo ${GROUP_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  return undefined;
}

function collectErrors<K extends string>(errors: Record<K, string | undefined>): FieldErrors<K> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  ) as FieldErrors<K>;
}

/** Devolve `data` já normalizado (como a API normaliza) e `fieldErrors` ({} se válido). */
export function validateCreateGroup(
  values: Partial<Record<GroupField, unknown>> = {},
): ValidationResult<CreateGroupData, GroupField> {
  const name = asString(values?.name).trim();
  const trimmedDescription = asString(values?.description).trim();
  const description = trimmedDescription === '' ? null : trimmedDescription;

  const data: CreateGroupData = { name, description };
  const fieldErrors = collectErrors({
    name: nameError(data.name),
    description: descriptionError(data.description),
  });

  return { data, fieldErrors };
}
