# Plano: login com e-mail ou username

- **Branch:** `feat/login-username` (a partir da `main` atualizada).
- **Depende de:** nada. Sem migration: `users.username` já é único (`@unique`) e guardado em minúsculas.
- **Skills:** `criar-endpoint` (mudança em rota existente, TDD) e `criar-tela` (formulário de login).

## Objetivo

Na tela `/login`, a pessoa digita **e-mail ou username** no mesmo campo, mais a senha. O resto não muda: os mesmos cookies, a mesma sessão e o mesmo 401 genérico quando algo não confere.

## Como funciona hoje

| Camada             | Arquivo                                                                                    | Comportamento atual                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Controller         | `src/app/api/v1/sessions/route.js`                                                         | `POST` repassa o corpo para `session.create`. **Não muda.**                                                                                                                  |
| Model              | `src/models/session.js`                                                                    | `loginSchema = { email: z.email(), password }` → `user.findOneByEmailWithHash(email)` → compara com bcrypt (ou com o hash descartável se a conta não existe) → 401 genérico. |
| Model              | `src/models/user.js`                                                                       | `findOneByEmailWithHash(email)`: `findUnique` por e-mail normalizado (`trim` + `toLowerCase`).                                                                               |
| Validação no front | `src/lib/validation/user.js`                                                               | `validateLogin` exige e-mail válido (`EMAIL_PATTERN`). Já existe `USERNAME_PATTERN` (`^[a-z0-9_]+$`), usado no cadastro.                                                     |
| Tela               | `src/components/features/LoginForm.jsx`                                                    | Campo `email` (`type="email"`, `autoComplete="email"`), envia `{ email, password }`. Depois do cadastro, preenche o e-mail lido de `SIGNUP_EMAIL_KEY`.                       |
| Testes             | `tests/integration/api/v1/sessions/post.test.js`, `tests/unit/lib/validation/user.test.js` | Cobrem login por e-mail, e-mail em maiúsculas, 401 genérico e 400 com corpo inválido.                                                                                        |
| Helper de teste    | `tests/orchestrator.js`                                                                    | `createSession(user)` chama `session.create({ email, password })`.                                                                                                           |
| Spec               | `public/openapi.yaml`                                                                      | `LoginInput` com `email` (format `email`) obrigatório; 401 com `action` citando "e-mail".                                                                                    |

## Decisões

| Tema                 | Decisão                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Campo do corpo       | Novo campo **`identifier`** (e-mail ou username). Nome neutro, porque o valor pode ser qualquer um dos dois.                                                                                                                                                                                                                                             |
| Compatibilidade      | `email` continua aceito como **alias** de `identifier`. Motivo: o app é PWA e um bundle antigo em cache ainda envia `{ email }` logo depois do deploy. Se vierem os dois, vale `identifier`. Removemos o alias numa issue futura (anotar no `docs/roadmap-backend.md` ou abrir a demanda).                                                               |
| Como decidir o tipo  | Tem `@` → e-mail; não tem → username. Sem ambiguidade: o regex do username (`^[a-z0-9_]+$`) não permite `@`, e todo e-mail tem. Uma consulta só, sem "tenta um e depois o outro".                                                                                                                                                                        |
| Normalização         | `trim` + `toLowerCase` nos dois casos (já é como e-mail e username são gravados). `' Maria '` e `'MARIA'` acham `maria`.                                                                                                                                                                                                                                 |
| Validação na API     | `identifier`: string, obrigatória, de 1 a 254 caracteres (254 é o limite prático de e-mail). **Não** valida o formato de e-mail/username na API: um formato inválido não acha conta e cai no 401 genérico. Assim o 400 fica só para corpo malformado (campo ausente, tipo errado, vazio), e a API não revela as regras de formato de cada identificador. |
| Validação no front   | Mais estrita que a API, só para ajudar: vazio → "Informe o e-mail ou username."; com `@` → aplica `EMAIL_PATTERN` ("Informe um e-mail válido."); sem `@` → aplica `USERNAME_PATTERN` e o tamanho de 3 a 30 ("Informe um username válido."). Erro de formato aparece no campo, sem gastar requisição.                                                     |
| Mensagem do 401      | `message` igual ("Dados de autenticação não conferem."); `action` vira **"Verifique o e-mail ou username e a senha enviados."**. Continua idêntica para conta inexistente e senha errada.                                                                                                                                                                |
| Enumeração de contas | O username é público no app (convites usam), então o atacante já tem a lista. O que não pode vazar é _qual_ parte errou: resposta, status e tempo iguais para username inexistente e senha errada. O hash descartável (`getDummyHash`) já iguala o tempo; o teste cobre a resposta.                                                                      |
| Força bruta          | Login por username facilita tentar senhas sem saber o e-mail. Não há rate limit hoje. **Fora do escopo** deste plano, mas registrar como demanda separada (skill `criar-demanda`).                                                                                                                                                                       |
| Token / JWT          | Não muda. O payload já tem `username`.                                                                                                                                                                                                                                                                                                                   |

## Arquivos

### Alterados

| Arquivo                                          | Mudança                                                                                                               |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `tests/integration/api/v1/sessions/post.test.js` | Casos novos (etapa 1) e `action` nova no teste de 401.                                                                |
| `src/models/user.js`                             | Nova `findOneByUsernameWithHash(username)` (uso interno, com `passwordHash`), exportada.                              |
| `src/models/session.js`                          | `loginSchema` com `identifier` (+ alias `email`), escolha do finder por `@`, `action` nova no `invalidCredentials`.   |
| `tests/unit/lib/validation/user.test.js`         | Casos de `validateLogin` com `identifier`.                                                                            |
| `src/lib/validation/user.js`                     | `validateLogin` trabalha com `identifier`; comentário de espelhamento atualizado.                                     |
| `src/components/features/LoginForm.jsx`          | Campo `identifier`, rótulo, atributos de teclado/autofill, texto do banner pós-cadastro.                              |
| `tests/orchestrator.js`                          | `createSession` passa a mandar `{ identifier: user.email, password }` (o alias continua coberto pelo teste dedicado). |
| `public/openapi.yaml`                            | `LoginInput` e o 401 de `POST /sessions`.                                                                             |
| `AGENTS.md`, `docs/arquitetura.md`               | "Login por e-mail ou username + senha".                                                                               |

### Novos

Nenhum.

## Etapas

### 1. Testes de integração falhando (TDD)

Em `tests/integration/api/v1/sessions/post.test.js`, adicionar:

1. **Login por username:** `login({ identifier: user.username, password })` → 201, mesmo corpo e mesmos cookies do login por e-mail (pode reaproveitar as asserções do primeiro teste).
2. **Login por e-mail via `identifier`:** `login({ identifier: user.email, password })` → 201.
3. **Normalização do username:** `identifier: \` ${user.username.toUpperCase()} \`` → 201.
4. **Alias `email`:** o teste atual `login({ email, password })` continua 201 (já existe, só confirmar que segue passando).
5. **Precedência:** `{ identifier: user.username, email: 'outro@example.com', password }` → 201 (vale o `identifier`).
6. **401 genérico com username:** username inexistente e username certo com senha errada → os dois 401 com o **mesmo** corpo, e sem `Set-Cookie`.
7. **400:** `{ identifier: '' , password: 'x' }`, `{ password: 'x' }` (sem identificador) e `{ identifier: 123, password: 'x' }` → `ValidationError` com a mensagem "Informe o e-mail ou username.".
8. **Sem 400 para formato estranho:** `{ identifier: 'nao-e-email', password: 'x' }` → **401** (hoje é 400; o teste antigo "retorna 400 com corpo inválido" muda de entrada para `{ identifier: '' }` ou `{}`).
9. Atualizar o `expected.action` do teste de 401 existente para "Verifique o e-mail ou username e a senha enviados.".

Rodar `npm run test:integration -- sessions/post` e ver os casos novos falharem pelo motivo certo.

### 2. Model `user`

Em `src/models/user.js`, ao lado de `findOneByEmailWithHash`:

```js
// Uso interno (login): inclui passwordHash. Nunca devolva isto numa resposta.
function findOneByUsernameWithHash(username) {
  return prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
}
```

Exportar no objeto `default`.

### 3. Model `session`

Em `src/models/session.js`:

```js
const identifierSchema = z
  .string({ error: 'Informe o e-mail ou username.' })
  .trim()
  .toLowerCase()
  .min(1, 'Informe o e-mail ou username.')
  .max(254, 'Informe o e-mail ou username.');

// `email` é o nome antigo do campo (bundles em cache do PWA ainda o enviam).
const loginSchema = z.preprocess(
  (input) =>
    input && typeof input === 'object' && input.identifier === undefined
      ? { ...input, identifier: input.email }
      : input,
  z.object({
    identifier: identifierSchema,
    password: /* igual ao atual */,
  }),
);

function findAccount(identifier) {
  return identifier.includes('@')
    ? user.findOneByEmailWithHash(identifier)
    : user.findOneByUsernameWithHash(identifier);
}
```

- `create` passa a usar `findAccount(identifier)`; o resto (hash descartável, `invalidCredentials`, `issueTokens`) fica igual.
- `invalidCredentials().action` → "Verifique o e-mail ou username e a senha enviados.".
- Conferir que o `ZodError` do `preprocess` continua virando `ValidationError` com a mensagem em pt-BR (o caminho do erro passa a ser `identifier`).

Rodar de novo os testes da etapa 1: devem passar. Rodar a suíte de integração inteira (`npm run test:integration`), porque `orchestrator.createSession` passa pelo `session.create`.

### 4. Helper de teste

`tests/orchestrator.js`: `createSession` manda `{ identifier: user.email, password: user.password }`. O alias fica coberto pelo teste dedicado da etapa 1 e não por acidente em todos os testes.

### 5. Validação no front

Em `src/lib/validation/user.js`:

```js
function identifierError(identifier) {
  if (!identifier) return 'Informe o e-mail ou username.';
  if (identifier.includes('@')) {
    return EMAIL_PATTERN.test(identifier) ? undefined : 'Informe um e-mail válido.';
  }
  if (identifier.length < 3 || identifier.length > 30 || !USERNAME_PATTERN.test(identifier)) {
    return 'Informe um username válido.';
  }
  return undefined;
}

export function validateLogin(values = {}) {
  const data = {
    identifier: asString(values.identifier).trim().toLowerCase(),
    password: asString(values.password),
  };
  // ...
}
```

Atualizar o comentário do topo: `validateLogin` espelha `loginSchema` de `src/models/session.js`, e **no front a regra é mais estrita** (formato de e-mail/username), de propósito.

Testes em `tests/unit/lib/validation/user.test.js` (`describe('validateLogin')`): normaliza (`' Maria@Example.com '` → `maria@example.com`; `' MARIA_1 '` → `maria_1`); vazio; e-mail inválido (`maria@`); username inválido (`ma`, `maria-silva`, 31 caracteres); username válido sem erro; senha acima de 72.

### 6. Tela de login

Em `src/components/features/LoginForm.jsx`:

- `FIELDS = ['identifier', 'password']` e estado inicial `{ identifier: '', password: '' }`.
- Campo:
  ```jsx
  <FormField
    label="E-mail ou username"
    type="text"
    inputMode="email" // teclado com @ no celular, útil nos dois casos
    autoComplete="username" // padrão para o identificador de login; gerenciadores de senha entendem
    autoCapitalize="none"
    autoCorrect="off"
    spellCheck={false}
    {...fieldProps('identifier')}
  />
  ```
- Pré-preenchimento pós-cadastro: o efeito passa a gravar em `identifier` (a chave `SIGNUP_EMAIL_KEY` e o `SignupForm` não mudam).
- Banner de conta criada: "Entre com seu e-mail ou username e a senha."
- Envio: `apiFetch('/sessions', { method: 'POST', body: data })` já manda `{ identifier, password }` vindo do `validateLogin`.

Validar com `npm run lint` e no navegador (etapa 9).

### 7. Spec OpenAPI

Em `public/openapi.yaml`:

- `LoginInput`:
  ```yaml
  LoginInput:
    type: object
    required: [password]
    properties:
      identifier:
        type: string
        minLength: 1
        maxLength: 254
        description: E-mail ou username. Com `@` é tratado como e-mail; sem, como username.
        examples: [maria@exemplo.com, maria_silva]
      email:
        type: string
        deprecated: true
        description: Nome antigo de `identifier`, aceito por compatibilidade. Ignorado se `identifier` vier.
      password:
        type: string
        format: password
        maxLength: 72
    anyOf:
      - required: [identifier]
      - required: [email]
  ```
- `POST /sessions`: descrição ("Valida e-mail ou username e senha…"), descrição do 401 ("Credenciais não conferem.") e o exemplo com a `action` nova.
- `npm run test:unit -- openapi` para validar a spec.

### 8. Documentação

- `AGENTS.md`, seção "Domínio": "Login por e-mail ou username + senha (`bcryptjs`)…".
- `docs/arquitetura.md`, linha de **Auth**: "e-mail ou username + senha → JWT…".
- Abrir demanda separada para rate limit de login (skill `criar-demanda`) e para remover o alias `email` depois de um tempo.

### 9. Verificação

1. `npm run test:coverage` (o piso de `src/models` e `src/lib` precisa continuar passando).
2. `npm run lint` e `npm run format:check`.
3. No navegador (`npm run dev`, celular ou DevTools em modo mobile):
   - login com e-mail; com username; com username em maiúsculas;
   - username inexistente e senha errada → mesmo banner de erro, senha limpa;
   - `ma` e `maria@` → erro no campo, sem requisição (aba Network);
   - cadastro novo → `/login?created=1` com o e-mail preenchido e foco na senha;
   - gerenciador de senha do navegador oferece salvar/preencher o campo.

## Fora do escopo

- Rate limit / bloqueio por tentativas no login.
- Remoção do alias `email` (fazer depois que bundles antigos saírem de circulação).
- Login por telefone ou social.
