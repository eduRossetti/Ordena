/**
 * Seed do ambiente de desenvolvimento: zera o banco e recria sempre os mesmos dados.
 *
 *   dono   (dono@ordena.dev)   OWNER  · 1 tarefa atribuída
 *   admin  (admin@ordena.dev)  ADMIN  · 1 tarefa atribuída
 *   membro (membro@ordena.dev) MEMBER · 1 tarefa atribuída
 *
 * Os três estão no grupo "Casa" e todos têm a senha `123456789`.
 * Rode com `npm run db:seed`. **Apaga todos os dados** do banco de `DATABASE_URL`.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../infra/prisma/generated/client.ts';

const PASSWORD = '123456789';

if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
  console.error('Seed recusado: ele apaga o banco inteiro e só roda em desenvolvimento.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida. Copie .env.example para .env.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const USERS = [
  { username: 'dono', name: 'Dona Maria', email: 'dono@ordena.dev', role: 'OWNER' },
  { username: 'admin', name: 'Admin Carlos', email: 'admin@ordena.dev', role: 'ADMIN' },
  { username: 'membro', name: 'Membro Ana', email: 'membro@ordena.dev', role: 'MEMBER' },
];

const TASKS = {
  dono: { title: 'Fazer a lista de compras', priority: 'HIGH' },
  admin: { title: 'Pagar a conta de luz', priority: 'MEDIUM' },
  membro: { title: 'Tirar o lixo', priority: 'LOW' },
};

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE task_completions, task_assignees, tasks, group_invites, group_members, groups, sessions, users CASCADE',
  );

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const created = {};
  for (const { role: _role, ...data } of USERS) {
    created[data.username] = await prisma.user.create({ data: { ...data, passwordHash } });
  }

  const group = await prisma.group.create({
    data: {
      name: 'Casa',
      description: 'Grupo de desenvolvimento',
      members: {
        create: USERS.map(({ username, role }) => ({ userId: created[username].id, role })),
      },
    },
  });

  for (const [username, task] of Object.entries(TASKS)) {
    await prisma.task.create({
      data: {
        ...task,
        groupId: group.id,
        createdById: created[username].id,
        assignees: { create: { userId: created[username].id } },
      },
    });
  }

  console.log(
    `Seed ok: grupo "${group.name}" com ${USERS.length} usuários e ${Object.keys(TASKS).length} tarefas.`,
  );
  for (const { email, role } of USERS)
    console.log(`  ${role.padEnd(6)} ${email}  senha: ${PASSWORD}`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
