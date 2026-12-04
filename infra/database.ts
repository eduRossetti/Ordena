import { PrismaClient, type Prisma } from './prisma/generated/client';
import { PrismaPg } from '@prisma/adapter-pg';

function createClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

// Singleton: evita abrir conexões demais no hot reload do `next dev`.
const globalForPrisma = globalThis as typeof globalThis & { __ordenaPrisma?: PrismaClient };
export const prisma: PrismaClient = globalForPrisma.__ordenaPrisma ?? createClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.__ordenaPrisma = prisma;

/** Cliente fora ou dentro de uma transação (`prisma.$transaction(async (tx) => ...)`). */
export type DbClient = Prisma.TransactionClient | typeof prisma;

/** Violação de UNIQUE no Prisma (`P2002`); `meta` diz qual restrição. */
export function hasUniqueConstraintCode(
  error: unknown,
): error is { code: 'P2002'; meta?: unknown } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/** Asserção só de tipo: `ExpectTrue<X>` não compila se `X` não for `true`. */
export type ExpectTrue<T extends true> = T;
