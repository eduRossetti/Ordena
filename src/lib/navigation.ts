export const TABS = [
  { href: '/', label: 'Tarefas', icon: 'checklist' },
  { href: '/group', label: 'Grupo', icon: 'people' },
  { href: '/profile', label: 'Perfil', icon: 'person' },
];

export function isTabActive(pathname, href) {
  if (!pathname) return false;
  if (href === '/') {
    return pathname === '/' || pathname === '/tasks' || pathname.startsWith('/tasks/');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Diz se "voltar" fica dentro do app. Com a Navigation API, confere a origem da entrada anterior
 * (link externo na mesma aba não conta); sem ela, cai no tamanho do histórico.
 */
export function canGoBackInApp(win = window) {
  const nav = win.navigation;
  if (nav?.entries && nav.currentEntry) {
    const previous = nav.entries()[nav.currentEntry.index - 1];
    if (!previous?.url) return false;
    try {
      return new URL(previous.url).origin === win.location.origin;
    } catch {
      return false;
    }
  }
  return win.history.length > 1;
}

/**
 * Diz se "voltar" leva exatamente à tela `pathname` do app (a query da entrada anterior é
 * ignorada, então os filtros da lista são preservados). Sem a Navigation API não dá para ler a
 * entrada anterior: cai no tamanho do histórico, como `canGoBackInApp`.
 */
export function canGoBackTo(pathname, win = window) {
  const nav = win.navigation;
  if (nav?.entries && nav.currentEntry) {
    const previous = nav.entries()[nav.currentEntry.index - 1];
    if (!previous?.url) return false;
    try {
      const url = new URL(previous.url);
      return url.origin === win.location.origin && url.pathname === pathname;
    } catch {
      return false;
    }
  }
  return win.history.length > 1;
}
