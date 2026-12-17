import { z } from 'zod';
import { prisma } from 'infra/database';
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from 'infra/errors';
import password from '@/models/password';

const publicSelect = {
  id: true,
  username: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

// Espelhado em src/lib/validation/user.js (validação do formulário). Mude os dois juntos.
const createSchema = z.object({
  username: z
    .string({ error: 'Informe o username.' })
    .trim()
    .toLowerCase()
    .min(3, 'O username deve ter de 3 a 30 caracteres.')
    .max(30, 'O username deve ter de 3 a 30 caracteres.')
    .regex(/^[a-z0-9_]+$/, 'O username só pode ter letras, números e _.'),
  name: z
    .string({ error: 'Informe o nome.' })
    .trim()
    .min(1, 'Informe o nome.')
    .max(80, 'O nome deve ter no máximo 80 caracteres.'),
  email: z
    .string({ error: 'Informe o e-mail.' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Informe um e-mail válido.')),
  password: z
    .string({ error: 'Informe a senha.' })
    .min(8, 'A senha deve ter de 8 a 72 caracteres.')
    .max(72, 'A senha deve ter de 8 a 72 caracteres.'),
});

// Espelhado em src/lib/validation/user.js (validação do formulário). Mude os dois juntos.
const changePasswordSchema = z.object({
  currentPassword: z
    .string({ error: 'Informe a senha atual.' })
    .min(1, 'Informe a senha atual.')
    .max(72, 'A senha deve ter de 8 a 72 caracteres.'),
  newPassword: z
    .string({ error: 'Informe a nova senha.' })
    .min(8, 'A senha deve ter de 8 a 72 caracteres.')
    .max(72, 'A senha deve ter de 8 a 72 caracteres.'),
});

async function create(input) {
  const data = createSchema.parse(input);

  try {
    return await prisma.user.create({
      data: {
        username: data.username,
        name: data.name,
        email: data.email,
        passwordHash: await password.hash(data.password),
      },
      select: publicSelect,
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      const target = JSON.stringify(error.meta ?? {});
      if (target.includes('username')) {
        throw new ConflictError({
          message: 'Este username já está em uso.',
          action: 'Escolha outro username.',
          cause: error,
        });
      }
      throw new ConflictError({
        message: 'Este e-mail já está em uso.',
        action: 'Use outro e-mail ou faça login.',
        cause: error,
      });
    }
    throw error;
  }
}

async function findOneById(id) {
  const found = await prisma.user.findUnique({ where: { id }, select: publicSelect });
  if (!found) throw new NotFoundError({ message: 'Usuário não encontrado.' });
  return found;
}

// Usuário dono de um token válido. Se a conta sumiu, a sessão não vale mais (401, não 404).
async function findAuthenticated(id) {
  const found = await prisma.user.findUnique({
    where: { id },
    select: {
      ...publicSelect,
      membership: {
        select: {
          groupId: true,
          role: true,
          group: { select: { name: true } },
        },
      },
    },
  });
  if (!found) throw new UnauthorizedError({ message: 'Sessão inválida ou expirada.' });

  const { membership, ...userData } = found;
  return {
    ...userData,
    membership: membership
      ? {
          groupId: membership.groupId,
          groupName: membership.group.name,
          role: membership.role,
        }
      : null,
  };
}

// Uso interno (login): inclui passwordHash. Nunca devolva isto numa resposta.
function findOneByEmailWithHash(email) {
  return prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
}

// Uso interno (login): inclui passwordHash. Nunca devolva isto numa resposta.
function findOneByUsernameWithHash(username) {
  return prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
}

function wrongCurrentPassword() {
  return new ValidationError({
    message: 'A senha atual não confere.',
    action: 'Digite a senha atual corretamente.',
  });
}

// Troca a senha e encerra as outras sessões; a atual (`sessionId`) continua válida.
// Senha atual errada é 400, não 401: o front trata 401 como sessão expirada.
async function changePassword(userId, sessionId, input) {
  const data = changePasswordSchema.parse(input);
  if (data.newPassword === data.currentPassword) {
    throw new ValidationError({
      message: 'A nova senha deve ser diferente da atual.',
      action: 'Escolha uma senha diferente da atual.',
    });
  }

  const account = await prisma.user.findUnique({ where: { id: userId } });
  if (!account) throw new UnauthorizedError({ message: 'Sessão inválida ou expirada.' });

  if (!(await password.compare(data.currentPassword, account.passwordHash))) {
    throw wrongCurrentPassword();
  }

  const passwordHash = await password.hash(data.newPassword);
  await prisma.$transaction(async (tx) => {
    // Condicional no hash lido: se outra troca ganhou no meio, `count` é 0 e a senha atual
    // que foi conferida já não é a atual.
    const { count } = await tx.user.updateMany({
      where: { id: userId, passwordHash: account.passwordHash },
      data: { passwordHash },
    });
    if (count === 0) throw wrongCurrentPassword();
    // Na mesma transação, depois do update: pega também sessões criadas com a senha antiga
    // entre a leitura da conta e aqui.
    await tx.session.updateMany({
      where: { userId, revokedAt: null, id: { not: sessionId } },
      data: { revokedAt: new Date() },
    });
  });
}

const user = {
  create,
  changePassword,
  findOneById,
  findAuthenticated,
  findOneByEmailWithHash,
  findOneByUsernameWithHash,
  publicSelect,
};

export default user;
