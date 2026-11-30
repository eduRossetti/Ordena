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
