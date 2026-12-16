'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { UserContext } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import {
  clearCachedUser,
  onCachedUserChange,
  readCachedUser,
  writeCachedUser,
} from '@/lib/userCache';

// O cache muda por este provider (mesma aba, que relê a cada render) e por outras abas (evento
// `storage`, que também faz esta aba reler).
const subscribeToCache = onCachedUserChange;
// No servidor (pré-renderização) não há `localStorage`; o cliente lê o cache logo após hidratar.
const getServerCache = () => null;

/**
 * Usuário atual para a área logada (`useUser()`). Busca `GET /user` ao montar e, enquanto ele não
 * chega, usa o último usuário salvo no `localStorage` (`src/lib/userCache.js`): as telas já
 * disparam as buscas de tarefas e grupo em paralelo, sem esperar o `/user` (stale-while-revalidate).
 */
export default function UserProvider({ children }) {
  const router = useRouter();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState({
    status: 'loading',
    user: null,
    error: null,
    refreshing: false,
  });
  const pendingResolversRef = useRef([]);
  const cachedUser = useSyncExternalStore(subscribeToCache, readCachedUser, getServerCache);

  const reload = useCallback(() => {
    // `reload()` só roda depois de algo que pode ter mudado o usuário (sair do grupo, aceitar
    // convite, transferir a posse...). Se a resposta falhar, o cache velho não pode virar verdade.
    clearCachedUser();
    return new Promise((resolve) => {
      pendingResolversRef.current.push(resolve);
      // Com dados já carregados, mantém a tela (status 'ready') e só marca `refreshing`.
      setState((current) =>
        current.user
          ? { ...current, refreshing: true }
          : { ...current, status: 'loading', error: null },
      );
      setReloadCount((count) => count + 1);
    });
  }, []);

  useEffect(() => {
    // O array é o mesmo durante toda a vida do provider (só é esvaziado com `splice`).
    const resolvers = pendingResolversRef.current;
    return () => {
      // Desmontou: quem espera recebe `null` e não deve navegar (`reload()` só devolve
      // o resultado de `GET /user` quando a resposta chegou de fato).
      for (const resolve of resolvers.splice(0)) resolve(null);
    };
  }, []);

  // Outra aba entrou com outra conta neste navegador: recarrega, em vez de seguir mostrando a
  // anterior. Gravar/limpar a MESMA conta não dispara nada (evita as abas se recarregarem em loop).
  const currentUserIdRef = useRef(null);
  useEffect(() => {
    return onCachedUserChange((next) => {
      if (next && next.id !== currentUserIdRef.current) reload();
    });
  }, [reload]);

  useEffect(() => {
    const controller = new AbortController();

    function flushResolvers(result) {
      const resolvers = pendingResolversRef.current.splice(0);
      for (const resolve of resolvers) resolve(result);
    }

    apiFetch('/user', { signal: controller.signal })
      .then((result) => {
        // Abortado por um reload mais novo: a resposta é velha, só a mais recente vale.
        if (controller.signal.aborted) return;
        if (result.ok) {
          writeCachedUser(result.data);
          setState({ status: 'ready', user: result.data, error: null, refreshing: false });
        } else if (result.status === 401) {
          clearCachedUser();
          // Sai da tela com o usuário antigo: relê o cache já limpo em vez de seguir exibindo-o.
          setState({ status: 'loading', user: null, error: null, refreshing: false });
          router.replace('/login');
        } else {
          setState({ status: 'error', user: null, error: result.error, refreshing: false });
        }
        flushResolvers(result);
      })
      .catch(() => {
        // Abortado ao desmontar ou ao recarregar: se foi outro reload, os resolvers
        // ficam na fila e serão concluídos quando a requisição mais recente terminar.
      });

    return () => controller.abort();
  }, [reloadCount, router]);

  const value = useMemo(() => {
    // Sem usuário confirmado pelo `/user` (carregando ou falhou, ex.: sem rede), usa o do cache:
    // as telas abrem e disparam as próprias buscas sem esperar. A resposta do `/user` substitui.
    // `fromCache` marca esse usuário como não confirmado; se o `/user` falhou, `error` o explica
    // (o `UserStaleNotice` avisa e oferece tentar de novo).
    if (!state.user && cachedUser) {
      return {
        status: 'ready',
        user: cachedUser,
        error: state.status === 'error' ? state.error : null,
        refreshing: state.status === 'loading',
        fromCache: true,
        reload,
      };
    }
    return { ...state, fromCache: false, reload };
  }, [state, cachedUser, reload]);

  useEffect(() => {
    currentUserIdRef.current = value.user?.id ?? null;
  }, [value.user]);

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}
