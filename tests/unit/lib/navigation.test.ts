import { TABS, canGoBackInApp, canGoBackTo, isTabActive } from '@/lib/navigation';

describe('TABS', () => {
  test('define as 3 abas principais na ordem esperada', () => {
    expect(TABS.map((tab) => ({ href: tab.href, label: tab.label }))).toEqual([
      { href: '/', label: 'Tarefas' },
      { href: '/group', label: 'Grupo' },
      { href: '/profile', label: 'Perfil' },
    ]);
  });
});

describe('isTabActive', () => {
  test('ativa a raiz "/" em "/", "/tasks" e subcaminhos de "/tasks", mas não em prefixos parecidos', () => {
    expect(isTabActive('/', '/')).toBe(true);
    expect(isTabActive('/tasks', '/')).toBe(true);
    expect(isTabActive('/tasks/new', '/')).toBe(true);
    expect(isTabActive('/tasks/550e8400-e29b-41d4-a716-446655440000', '/')).toBe(true);
    expect(isTabActive('/tasksx', '/')).toBe(false);
    expect(isTabActive('/group', '/')).toBe(false);
    expect(isTabActive('/profile', '/')).toBe(false);
  });

  test('ativa "/group" em "/group" e subcaminhos, mas não em prefixos parecidos', () => {
    expect(isTabActive('/group', '/group')).toBe(true);
    expect(isTabActive('/group/membros', '/group')).toBe(true);
    expect(isTabActive('/group/123/edit', '/group')).toBe(true);
    expect(isTabActive('/groupies', '/group')).toBe(false);
    expect(isTabActive('/', '/group')).toBe(false);
  });

  test('ativa "/profile" em "/profile" e subcaminhos, mas não em prefixos parecidos', () => {
    expect(isTabActive('/profile', '/profile')).toBe(true);
    expect(isTabActive('/profile/editar', '/profile')).toBe(true);
    expect(isTabActive('/profiles', '/profile')).toBe(false);
    expect(isTabActive('/', '/profile')).toBe(false);
  });

  test('retorna false quando pathname é nulo, indefinido ou vazio', () => {
    expect(isTabActive(null, '/')).toBe(false);
    expect(isTabActive(undefined, '/group')).toBe(false);
    expect(isTabActive('', '/profile')).toBe(false);
  });
});

describe('canGoBackInApp', () => {
  const location = { origin: 'https://ordena.app' };

  function windowWith(urls: string[], index: number) {
    return {
      location,
      history: { length: urls.length },
      navigation: {
        currentEntry: { index },
        entries: () => urls.map((url) => ({ url })),
      },
    };
  }

  test('é verdadeiro quando a entrada anterior é do app', () => {
    expect(
      canGoBackInApp(windowWith(['https://ordena.app/', 'https://ordena.app/tasks/1'], 1)),
    ).toBe(true);
  });

  test('é falso quando a entrada anterior é externa ou não existe', () => {
    expect(
      canGoBackInApp(windowWith(['https://web.whatsapp.com/', 'https://ordena.app/t'], 1)),
    ).toBe(false);
    expect(canGoBackInApp(windowWith(['https://ordena.app/t'], 0))).toBe(false);
  });

  test('sem Navigation API, usa o tamanho do histórico', () => {
    expect(canGoBackInApp({ location, history: { length: 3 } })).toBe(true);
    expect(canGoBackInApp({ location, history: { length: 1 } })).toBe(false);
  });
});

describe('canGoBackTo', () => {
  const location = { origin: 'https://ordena.app' };

  function windowWith(urls: string[], index: number) {
    return {
      location,
      history: { length: urls.length },
      navigation: {
        currentEntry: { index },
        entries: () => urls.map((url) => ({ url })),
      },
    };
  }

  test('é verdadeiro quando a entrada anterior é do app e tem o caminho pedido (ignora a query)', () => {
    const win = windowWith(
      ['https://ordena.app/?status=DONE&mine=1', 'https://ordena.app/tasks/1'],
      1,
    );
    expect(canGoBackTo('/', win)).toBe(true);
    expect(
      canGoBackTo(
        '/tasks/1',
        windowWith(['https://ordena.app/tasks/1', 'https://ordena.app/tasks/1/edit'], 1),
      ),
    ).toBe(true);
  });

  test('é falso quando a entrada anterior é outra tela, externa ou não existe', () => {
    expect(
      canGoBackTo(
        '/tasks/1',
        windowWith(['https://ordena.app/', 'https://ordena.app/tasks/1/edit'], 1),
      ),
    ).toBe(false);
    expect(
      canGoBackTo(
        '/',
        windowWith(['https://ordena.app/tasks/1/edit', 'https://ordena.app/tasks/1'], 1),
      ),
    ).toBe(false);
    expect(canGoBackTo('/', windowWith(['https://evil.example/', 'https://ordena.app/t'], 1))).toBe(
      false,
    );
    expect(canGoBackTo('/', windowWith(['https://ordena.app/t'], 0))).toBe(false);
  });

  test('sem Navigation API, usa o tamanho do histórico', () => {
    expect(canGoBackTo('/', { location, history: { length: 3 } })).toBe(true);
    expect(canGoBackTo('/', { location, history: { length: 1 } })).toBe(false);
  });
});
