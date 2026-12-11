'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Link, Spinner, Stack, Text } from '@primer/react';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import styles from './SessionStatus.module.css';

/**
 * Mostra se há sessão para o "Try it out" da documentação. Os cookies são httpOnly e o navegador
 * os envia sozinho, então não há token a colar: basta estar logado no app.
 */
export default function SessionStatus() {
  const [state, setState] = useState({ status: 'loading', user: null });

  const check = useCallback(async (signal) => {
    setState({ status: 'loading', user: null });
    try {
      const result = await apiFetch('/user', { signal });
      setState(result.ok ? { status: 'in', user: result.data } : { status: 'out', user: null });
    } catch {
      // AbortError: a tela saiu; nada a atualizar.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca inicial da sessão
    check(controller.signal);
    return () => controller.abort();
  }, [check]);

  if (state.status === 'loading') {
    return (
      <Stack direction="horizontal" align="center" gap="condensed" role="status">
        <Spinner size="small" />
        <Text className={styles.muted}>Verificando sua sessão…</Text>
      </Stack>
    );
  }

  if (state.status === 'in') {
    return (
      <StatusBanner
        variant="success"
        title={`Sessão ativa: ${state.user.name} (@${state.user.username})`}
        description="O “Try it out” já funciona nas rotas protegidas."
      />
    );
  }

  return (
    <StatusBanner
      variant="warning"
      title="Você não está logado"
      description={
        <span className={styles.actions}>
          <span>As rotas protegidas vão responder 401 até você entrar.</span>
          <Link href="/login" target="_blank" rel="noopener">
            Entrar (abre em outra aba)
          </Link>
          <Button size="small" onClick={() => check()}>
            Verificar de novo
          </Button>
        </span>
      }
    />
  );
}
