import {
  clearCachedUser,
  onCachedUserChange,
  readCachedUser,
  writeCachedUser,
} from '@/lib/userCache';

const KEY = 'ordena:user';

const user = {
  id: '01a27ee3-477a-74b8-99bf-ecdecb0b00d1',
  username: 'dono',
  name: 'Dona Maria',
  email: 'dono@ordena.dev',
  createdAt: '2026-12-16T12:45:53.914Z',
  updatedAt: '2026-12-16T12:45:53.914Z',
  membership: { groupId: '01a27ee3-4795-7336-9164-f1ab2f274150', groupName: 'Casa', role: 'OWNER' },
};

function fakeStorage() {
  const data = new Map();
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

let storage;

beforeEach(() => {
  storage = fakeStorage();
  globalThis.localStorage = storage;
});

afterEach(() => {
  delete globalThis.localStorage;
  jest.restoreAllMocks();
});

describe('writeCachedUser / readCachedUser', () => {
  test('grava e lê de volta o usuário', () => {
    writeCachedUser(user);
    expect(readCachedUser()).toEqual(user);
  });

  test('devolve o mesmo objeto enquanto o valor gravado não muda', () => {
    writeCachedUser(user);
    const first = readCachedUser();
    expect(readCachedUser()).toBe(first);
    writeCachedUser({ ...user, name: 'Outro nome' });
    expect(readCachedUser()).not.toBe(first);
    expect(readCachedUser().name).toBe('Outro nome');
  });

  test('aceita usuário sem grupo (membership null)', () => {
    writeCachedUser({ ...user, membership: null });
    expect(readCachedUser()).toEqual({ ...user, membership: null });
  });

  test('grava só os campos públicos conhecidos', () => {
    writeCachedUser({ ...user, accessToken: 'segredo', passwordHash: 'hash' });
    const stored = JSON.parse(storage.data.get(KEY));
    expect(stored.user).not.toHaveProperty('accessToken');
    expect(stored.user).not.toHaveProperty('passwordHash');
    expect(readCachedUser()).toEqual(user);
  });

  test('ignora usuário inválido ao gravar', () => {
    writeCachedUser(null);
    writeCachedUser({ name: 'Sem id' });
    expect(storage.data.has(KEY)).toBe(false);
  });
});

describe('readCachedUser', () => {
  test('devolve null sem nada gravado', () => {
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null com JSON inválido', () => {
    storage.data.set(KEY, '{quebrado');
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null com versão diferente', () => {
    storage.data.set(KEY, JSON.stringify({ v: 1, savedAt: Date.now(), user }));
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null com formato inesperado', () => {
    storage.data.set(KEY, JSON.stringify({ v: 2, savedAt: Date.now(), user: { name: 'Sem id' } }));
    expect(readCachedUser()).toBeNull();
    storage.data.set(
      KEY,
      JSON.stringify({ v: 2, savedAt: Date.now(), user: { ...user, membership: 'x' } }),
    );
    expect(readCachedUser()).toBeNull();
    storage.data.set(KEY, JSON.stringify('texto'));
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null quando falta qualquer campo que as telas usam (cache incompleto)', () => {
    // Um cache assim derrubava a tela inteira na renderização e nunca se corrigia sozinho.
    const incomplete = [
      { id: user.id, membership: null },
      { ...user, username: undefined },
      { ...user, name: undefined },
      { ...user, email: 42 },
      { ...user, membership: { groupId: user.membership.groupId, role: 'OWNER' } },
      { ...user, membership: { ...user.membership, groupName: null } },
    ];
    for (const broken of incomplete) {
      storage.data.set(KEY, JSON.stringify({ v: 2, savedAt: Date.now(), user: broken }));
      expect(readCachedUser()).toBeNull();
    }
  });

  test('ignora ao gravar um usuário com campos faltando', () => {
    writeCachedUser({ id: user.id, membership: null });
    writeCachedUser({ ...user, name: undefined });
    expect(storage.data.has(KEY)).toBe(false);
  });

  test('devolve null depois de 7 dias (cache velho demais)', () => {
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    writeCachedUser(user);
    jest.spyOn(Date, 'now').mockReturnValue(now + 6 * 24 * 60 * 60 * 1000);
    expect(readCachedUser()).toEqual(user);
    jest.spyOn(Date, 'now').mockReturnValue(now + 7 * 24 * 60 * 60 * 1000 + 1);
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null sem a data de gravação', () => {
    storage.data.set(KEY, JSON.stringify({ v: 2, user }));
    expect(readCachedUser()).toBeNull();
  });

  test('devolve null quando o localStorage lança (modo privado, bloqueado)', () => {
    storage.getItem = () => {
      throw new Error('SecurityError');
    };
    expect(readCachedUser()).toBeNull();
  });
});

describe('sem localStorage (servidor)', () => {
  test('ler devolve null e gravar/limpar não lançam', () => {
    delete globalThis.localStorage;
    expect(readCachedUser()).toBeNull();
    expect(() => writeCachedUser(user)).not.toThrow();
    expect(() => clearCachedUser()).not.toThrow();
  });
});

describe('falhas de escrita', () => {
  test('setItem que lança (cota estourada) não propaga', () => {
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => writeCachedUser(user)).not.toThrow();
  });

  test('removeItem que lança não propaga', () => {
    storage.removeItem = () => {
      throw new Error('SecurityError');
    };
    expect(() => clearCachedUser()).not.toThrow();
  });
});

describe('clearCachedUser', () => {
  test('apaga o usuário gravado', () => {
    writeCachedUser(user);
    clearCachedUser();
    expect(readCachedUser()).toBeNull();
    expect(storage.data.has(KEY)).toBe(false);
  });
});

describe('onCachedUserChange', () => {
  let listeners;

  beforeEach(() => {
    listeners = new Set();
    globalThis.addEventListener = (type, fn) => type === 'storage' && listeners.add(fn);
    globalThis.removeEventListener = (type, fn) => type === 'storage' && listeners.delete(fn);
  });

  afterEach(() => {
    delete globalThis.addEventListener;
    delete globalThis.removeEventListener;
  });

  function emit(key) {
    for (const fn of [...listeners]) fn({ key });
  }

  test('avisa com o usuário novo quando outra aba grava o cache', () => {
    const listener = jest.fn();
    onCachedUserChange(listener);
    writeCachedUser({ ...user, id: 'outra-conta' });
    emit(KEY);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ id: 'outra-conta' }));
  });

  test('avisa com null quando outra aba limpa o cache', () => {
    const listener = jest.fn();
    onCachedUserChange(listener);
    emit(KEY);
    expect(listener).toHaveBeenCalledWith(null);
  });

  test('ignora mudanças de outras chaves', () => {
    const listener = jest.fn();
    onCachedUserChange(listener);
    emit('outra-chave');
    expect(listener).not.toHaveBeenCalled();
  });

  test('a função devolvida para de avisar', () => {
    const listener = jest.fn();
    const unsubscribe = onCachedUserChange(listener);
    unsubscribe();
    emit(KEY);
    expect(listener).not.toHaveBeenCalled();
  });

  test('sem window (servidor) não faz nada e não lança', () => {
    delete globalThis.addEventListener;
    const unsubscribe = onCachedUserChange(jest.fn());
    expect(() => unsubscribe()).not.toThrow();
  });
});
