import type { Metadata } from 'next';
import RefreshSession from '@/components/features/RefreshSession';
import { safeNextPath } from '@/lib/safe-redirect';

export const metadata: Metadata = { title: 'Renovando sessão · Ordena' };

export default async function RefreshPage({ searchParams }: PageProps<'/refresh'>) {
  const { next } = await searchParams;

  return <RefreshSession next={safeNextPath(next)} />;
}
