'use client';

import { createContext, useContext } from 'react';

export const UserContext = createContext(null);

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser deve ser usado dentro de UserProvider.');
  }
  return context;
}

/**
 * `true` enquanto o usuário em uso veio só do cache local e o `/user` ainda não respondeu (nem
 * falhou). Nesse intervalo o grupo do cache pode já não valer (removido, grupo apagado).
 */
export function useAwaitingUser() {
  const { fromCache, error } = useUser();
  return Boolean(fromCache && !error);
}

/** Erro que significa "esse grupo não é (mais) seu": 403/404 nas buscas de grupo, tarefas, membros. */
export function isGroupUnavailable(error) {
  return error?.statusCode === 403 || error?.statusCode === 404;
}
