import { prisma } from 'infra/database';
import type {
  $Enums,
  Group,
  GroupInvite,
  GroupMember,
  Prisma,
  Task,
  User,
} from 'infra/prisma/generated/client';
import bcrypt from 'bcryptjs';
import session, { type SessionResult } from '@/models/session';

export type CreatedUser = User & { password: string };
export type CreatedSession = SessionResult & { cookie: string };

type UserOverrides = Partial<Prisma.UserCreateInput> & { password?: string };
type GroupOverrides = Partial<Omit<Prisma.GroupCreateInput, 'members'>>;
type InviteOverrides = Partial<
  Omit<Prisma.GroupInviteUncheckedCreateInput, 'groupId' | 'invitedUserId' | 'invitedById'>
>;
type TaskOverrides = Partial<Omit<Prisma.TaskUncheckedCreateInput, 'groupId' | 'createdById'>> & {
  assigneeIds?: string[];
};

let counter = 0;

async function clearDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE task_assignees, tasks, group_invites, group_members, groups, sessions, users CASCADE',
  );
}

// Grava direto no banco (sem passar pelo model) com senha conhecida.
async function createUser(overrides: UserOverrides = {}): Promise<CreatedUser> {
  counter += 1;
  const password = overrides.password ?? 'senha-forte-123';
  const { password: _ignored, ...rest } = overrides;
  const user = await prisma.user.create({
    data: {
      username: `user_${counter}_${Date.now()}`.slice(0, 30),
      name: `Usuário ${counter}`,
      email: `user${counter}_${Date.now()}@example.com`,
      passwordHash: await bcrypt.hash(password, 4),
      ...rest,
    },
  });
  return { ...user, password };
}

// Faz login pelo model e devolve os tokens e a string `Cookie` pronta para a request.
async function createSession(
  user: Pick<CreatedUser, 'email' | 'password'>,
): Promise<CreatedSession> {
  const tokens = await session.create({ email: user.email, password: user.password });
  return {
    ...tokens,
    cookie: `access_token=${tokens.accessToken}; refresh_token=${tokens.refreshToken}`,
  };
}

// Cria grupo e coloca `owner` como OWNER direto no banco.
async function createGroup(
  owner: Pick<User, 'id'>,
  overrides: GroupOverrides = {},
): Promise<Group> {
  counter += 1;
  return prisma.group.create({
    data: {
      name: `Grupo ${counter}`,
      description: null,
      ...overrides,
      members: {
        create: {
          userId: owner.id,
          role: 'OWNER',
        },
      },
    },
  });
}

// Adiciona usuário como membro do grupo direto no banco.
function addMember(
  group: Pick<Group, 'id'>,
  user: Pick<User, 'id'>,
  role: $Enums.GroupRole = 'MEMBER',
): Promise<GroupMember> {
  return prisma.groupMember.create({
    data: {
      groupId: group.id,
      userId: user.id,
      role,
    },
  });
}

// Cria convite direto no banco.
function createInvite(
  group: Pick<Group, 'id'>,
  invitedUser: Pick<User, 'id'>,
  invitedBy: Pick<User, 'id'> | null | undefined,
  overrides: InviteOverrides = {},
): Promise<GroupInvite> {
  return prisma.groupInvite.create({
    data: {
      groupId: group.id,
      invitedUserId: invitedUser.id,
      invitedById: invitedBy?.id ?? null,
      ...overrides,
    },
  });
}

// Cria tarefa direto no banco (com assignees opcionais via `assigneeIds`).
async function createTask(
  group: Pick<Group, 'id'>,
  createdBy: Pick<User, 'id'> | null | undefined,
  overrides: TaskOverrides = {},
): Promise<Task> {
  counter += 1;
  const { assigneeIds = [], ...rest } = overrides;
  return prisma.task.create({
    data: {
      groupId: group.id,
      title: `Tarefa ${counter}`,
      createdById: createdBy?.id ?? null,
      ...rest,
      ...(assigneeIds.length > 0
        ? {
            assignees: {
              create: assigneeIds.map((userId) => ({ userId })),
            },
          }
        : {}),
    },
  });
}

const orchestrator = {
  clearDatabase,
  createUser,
  createSession,
  createGroup,
  addMember,
  createInvite,
  createTask,
};

export default orchestrator;
