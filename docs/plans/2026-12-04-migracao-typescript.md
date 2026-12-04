# Plano — Migração de JavaScript para TypeScript

- **Branch:** `chore/typescript`, a partir da `origin/main` atualizada.
- **Tipo:** refatoração **sem mudança de comportamento**. Nenhuma rota, tela, mensagem ou regra muda. Os testes existentes são a rede de segurança: os mesmos casos, com os mesmos nomes, passando antes e depois.
- **Tamanho:** 122 arquivos de código (83 `.js`, 39 `.jsx`) + 4 configs + 1 script, ~9,5 mil linhas contando testes.

## Objetivo

1. Todo `.jsx` vira `.tsx` e todo `.js`/`.mjs` de código vira `.ts`, incluindo testes, helpers de teste, configs e scripts.
2. `tsconfig.json` com `strict: true`, sem `allowJs` no final e sem `any` explícito fora de casos documentados.
3. `package.json`, `lint-staged`, ESLint, Jest, CI e Vercel ajustados para TS, com um passo novo de checagem de tipos (`npm run typecheck`) no CI e na definição de pronto.
4. `npm run test:coverage`, `npm run lint`, `npm run format:check`, `npm run typecheck` e `npm run build` passando, com **o mesmo número de testes** e cobertura igual ou maior que a de antes.
5. `AGENTS.md`, skills e `docs/` atualizados para que humanos e agentes passem a criar `.ts`/`.tsx`.

## Fora de escopo

- Mudar regra de negócio, contrato da API, mensagens ou telas.
- Compartilhar schemas Zod entre front e model (eliminaria `src/lib/validation/`, mas muda comportamento e merece plano próprio).
- `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` e outras flags além do `strict`. Ficam para depois, se valer a pena.
- Remover testes. Os candidatos a obsoletos estão listados na seção [Testes que o TypeScript torna obsoletos](#testes-que-o-typescript-torna-obsoletos) e **só saem com aprovação**.

## O que já existe e ajuda

| Peça                   | Situação                                                                                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client do Prisma       | Já é TypeScript: o generator `prisma-client` gera `.ts` em `infra/prisma/generated/` (`client.ts`, `enums.ts`, `models/`). Hoje o `infra/database.js` importa isso a partir de JS.           |
| `typescript`           | Já está no `node_modules` (6.0.3), trazido pelo Prisma. Não está no `package.json`.                                                                                                          |
| Tipos das dependências | Zod 4, jose 6, next-connect 1 (`dist/types/edge.d.ts`), bcryptjs 3, Primer React 38, React 19 e `pg` trazem tipos. `@types/jest`, `@types/node` e `@types/react` já estão no `node_modules`. |
| Jest                   | `next/jest` usa SWC, que já transpila `.ts`/`.tsx`. Não precisa de `ts-jest`. O Jest 30 carrega `jest.config.ts` com o suporte nativo a TS do Node 24 (`process.features.typescript`).       |
| ESLint                 | `eslint-config-next` já inclui `eslint-config-next/typescript` e o `typescript-eslint` 8.74. O ESLint 9 carrega `eslint.config.ts` via `jiti` (2.7.0 já no `node_modules`, transitivo).      |
| Prisma config          | Prisma 7 aceita `prisma.config.ts`.                                                                                                                                                          |
| Node 24 (`.nvmrc`)     | Roda `.ts` direto (type stripping), o que serve para `scripts/dev-stop`.                                                                                                                     |
| Next 16.4              | Gera `next-env.d.ts` (já no `.gitignore`) e os helpers globais `PageProps`, `LayoutProps` e `RouteContext` em `next dev`, `next build` e `next typegen`.                                     |
| `.gitignore` / ESLint  | `next-env.d.ts` e `*.tsbuildinfo` já ignorados; `next-env.d.ts` já está no `globalIgnores` do ESLint.                                                                                        |

## Decisões

| Tema                                  | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Versão do TypeScript                  | **`typescript@~6.0.3` fixada.** A `latest` no npm é a 7.0.2, mas o `typescript-eslint` 8.74 exige `>=4.8.4 <6.1.0` e o TS 7 ainda não tem a API de compilador em JS. Instalar **antes** de renomear o primeiro arquivo; senão o `next dev` instala a versão mais nova sozinho. Subir para 7 quando o `typescript-eslint` suportar.                                                                                                                                                                                                                                                              |
| Rigor                                 | `strict: true` desde o primeiro arquivo. O projeto é pequeno; começar frouxo e apertar depois dá mais trabalho.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Migração gradual                      | `allowJs: true` durante a migração, para JS e TS conviverem e cada etapa terminar verde. Sai na última etapa.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Renomear com histórico                | Sempre `git mv arquivo.js arquivo.ts` (e `.jsx` → `.tsx`) num commit **só de renomeação** antes de editar o conteúdo, para o `git log --follow` e o blame continuarem funcionando.                                                                                                                                                                                                                                                                                                                                                                                                              |
| Imports                               | Os imports já são sem extensão (`'@/models/task'`, `'infra/errors'`), então renomear não quebra nenhum. Exceção: `tests/integration/global-setup.js` importa `'./setup-env.js'` com extensão; vira `'./setup-env'`.                                                                                                                                                                                                                                                                                                                                                                             |
| `paths` no `tsconfig`                 | `@/*` → `./src/*` e `infra/*` → `./infra/*`, **sem `baseUrl`** (descontinuado no TS 6; `paths` relativos ao `tsconfig.json` funcionam sem ele). Apagar o `jsconfig.json`.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `types` no `tsconfig`                 | Declarar `"types": ["node", "jest"]` explicitamente (no TS 6 o padrão de `types` deixou de incluir tudo de `@types/*`; conferir com `tsc --showConfig` e manter explícito de qualquer jeito). Sem isso `describe`/`test`/`expect` e `process` não existem nos testes.                                                                                                                                                                                                                                                                                                                           |
| Onde ficam os tipos de domínio        | Novo `src/types/api.ts`, **só tipos** (zero código em runtime). Tem o contrato da API: `Task`, `TaskAssignee`, `UserSummary`, `CurrentUser`, `Membership`, `Group`, `GroupMember`, `Invite`, `ApiErrorBody` e as uniões `TaskStatus`, `TaskPriority`, `GroupRole`, `InviteStatus`. Models e front importam daqui. O front **não** importa tipos de `@/models/*` nem do Prisma (a regra de camadas continua valendo também para `import type`).                                                                                                                                                  |
| Datas: model × JSON                   | Os models devolvem `Date`; o front recebe `string` (ISO) porque passa por `Response.json`. `src/types/api.ts` define o recurso como o model devolve (`TaskResource`, com `Date`) e um helper `Jsonify<T>` que troca `Date` por `string`; o front usa `Task = Jsonify<TaskResource>`. Assim um campo novo no model aparece nos dois lados.                                                                                                                                                                                                                                                       |
| Enums: Prisma × `src/types`           | `src/types/api.ts` declara as uniões literais (`'TODO' \| 'DONE'`) porque não pode importar o client do Prisma (o ESLint bloqueia `**/infra/prisma/generated/**` fora de `src/models`). Nos models, uma checagem só de tipo (`satisfies` / atribuição a `TaskStatus` a partir de `$Enums.TaskStatus`) garante que as duas listas não divergem: mudar o enum no schema quebra o `typecheck`.                                                                                                                                                                                                     |
| Entrada dos models                    | Funções que recebem corpo de requisição tipam o input como **`unknown`** (`task.create(user: AuthUser, groupId: string, input: unknown)`). Quem dá o tipo é o `schema.parse(input)` do Zod (`z.infer`). Isso deixa explícito que o corpo não é confiável.                                                                                                                                                                                                                                                                                                                                       |
| Usuário autenticado no next-connect   | Tipo `AuthUser = { id; username; name; sessionId }` em `infra/token.ts` (retorno de `verifyAccessToken`). Contexto do router: `ApiContext<P> = { params: Promise<P>; user?: AuthUser }`, usado em `createEdgeRouter<Request, ApiContext<{ groupId: string }>>()`. Como o next-connect exige o mesmo `Ctx` para todos os handlers, `user` é opcional no tipo. Para não espalhar `ctx.user!`, entra **`controller.requireUser(ctx)`**: devolve `ctx.user` ou lança `UnauthorizedError`. Em runtime é a mesma coisa de hoje (o `authenticate` sempre roda antes), só que sem asserção de não nulo. |
| `params` vindos do Next               | O `next build` valida que o segundo argumento dos `GET`/`POST`/… exportados aceita `RouteContext<'/api/v1/...'>`. `ApiContext<P>` com `params: Promise<P>` e `user` opcional é compatível. Os testes de integração já passam `{ params: Promise.resolve({ groupId }) }`, que também é compatível.                                                                                                                                                                                                                                                                                               |
| Erros públicos                        | `PublicError` ganha campos declarados (`action: string`, `statusCode: number`) e o tipo `PublicErrorOptions`. As subclasses recebem `Partial<Pick<PublicErrorOptions, 'message' \| 'action' \| 'cause'>>`. `toJSON()` devolve `ApiErrorBody`.                                                                                                                                                                                                                                                                                                                                                   |
| `apiFetch`                            | Vira genérico: `apiFetch<T>(path, init?)` devolve `Promise<ApiResult<T>>`, com `ApiResult<T> = { ok: true; status: number; data: T } \| { ok: false; status: number; error: ApiErrorBody }`. Mesma lógica de hoje; o union discriminado por `ok` faz o TS obrigar a checar o erro antes de usar `data`.                                                                                                                                                                                                                                                                                         |
| Estado dos hooks                      | `useTasks`, `useTask`, `useGroupMembers` e `useUser` tipam o estado como união discriminada por `status` (`'loading' \| 'ready' \| 'error'`) e exportam o tipo do retorno.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Props de componentes                  | `type Props = { ... }` logo acima do componente, sem `React.FC`. Props de componentes do Primer reaproveitadas com `ComponentProps<typeof Button>` quando o componente só repassa props.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Telas e layouts                       | `page.tsx` e `layout.tsx` usam os helpers globais do Next (`PageProps<'/tasks/[taskId]'>`, `LayoutProps<'/'>`) quando recebem props. As de hoje são quase todas `'use client'` sem props, então a maioria só muda a extensão.                                                                                                                                                                                                                                                                                                                                                                   |
| CSS Modules                           | Nada a fazer: `next-env.d.ts` declara `*.module.css`. Rodar `next typegen` antes do `tsc` para o arquivo existir (ele não é versionado).                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `globalThis` no singleton do Prisma   | `infra/database.ts` declara o tipo com `const globalForPrisma = globalThis as typeof globalThis & { __ordenaPrisma?: PrismaClient }`. Mesmo comportamento.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Navigation API (`src/lib/navigation`) | `canGoBackInApp(win)` e `canGoBackTo(pathname, win)` recebem uma interface mínima local (`BrowserLike` com `navigation?`, `location.origin`, `history.length`), não `Window`. Assim o código não depende de o `lib.dom` do TS ter a Navigation API e os testes continuam passando objetos falsos sem `as`.                                                                                                                                                                                                                                                                                      |
| Configs                               | `next.config.ts` (`NextConfig`), `prisma.config.ts`, `jest.config.ts` (`Config` de `jest`) e `eslint.config.ts`. Para o ESLint, `jiti` entra como devDependency explícita (hoje é só transitiva e pode sumir num `npm ci`).                                                                                                                                                                                                                                                                                                                                                                     |
| `scripts/dev-stop`                    | `scripts/dev-stop.mjs` → `scripts/dev-stop.ts`, executado com `node scripts/dev-stop.ts` (type stripping nativo do Node 24). Só sintaxe apagável: anotações de tipo sim, `enum`/`namespace`/parameter properties não.                                                                                                                                                                                                                                                                                                                                                                           |
| `any`                                 | Proibido no código de produção, com duas exceções aceitas e comentadas: o retorno `Promise<any>` do `router.handler` do next-connect (vem da lib) e mocks de `fetch` nos testes. A regra `@typescript-eslint/no-explicit-any` fica em `error` fora de `tests/`.                                                                                                                                                                                                                                                                                                                                 |

## Mudanças de configuração

### `package.json`

**devDependencies novas** (versões fixadas como no resto do projeto):

| Pacote             | Versão   | Por quê                                            |
| ------------------ | -------- | -------------------------------------------------- |
| `typescript`       | `~6.0.3` | Compilador; ver decisão "Versão do TypeScript".    |
| `@types/node`      | `^24`    | Bate com o Node do `.nvmrc`.                       |
| `@types/react`     | `^19`    | Hoje só transitivo.                                |
| `@types/react-dom` | `^19`    | Idem.                                              |
| `jiti`             | `^2.7.0` | O ESLint precisa dele para ler `eslint.config.ts`. |

**scripts:**

| Script           | Hoje                                                               | Depois                                                                                  |
| ---------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `typecheck`      | —                                                                  | `next typegen && tsc --noEmit`                                                          |
| `dev:stop`       | `node scripts/dev-stop.mjs`                                        | `node scripts/dev-stop.ts`                                                              |
| `vercel-build`   | `prisma migrate deploy --config prisma.config.js && next build`    | `prisma migrate deploy --config prisma.config.ts && next build`                         |
| `test`, `test:*` | `NODE_OPTIONS=--experimental-vm-modules jest ...`                  | Sem mudança no comando: o Jest acha o `jest.config.ts` sozinho. Conferir na etapa 1.    |
| `lint`           | `eslint .`                                                         | Sem mudança: o ESLint 9 acha o `eslint.config.ts` sozinho (com `jiti`).                 |
| `build`, `dev`   | `next build`, `npm run db:up && prisma migrate deploy && next dev` | Sem mudança no comando. O `next build` passa a checar tipos também (é o padrão com TS). |

O `typecheck` roda `next typegen` primeiro porque `next-env.d.ts` e os tipos de rota (`RouteContext`, `PageProps`) não são versionados: num clone limpo ou no CI, `tsc` sozinho falharia.

**`lint-staged`:**

```json
"lint-staged": {
  "*.{ts,tsx,js,mjs}": ["eslint --fix --no-warn-ignored", "prettier --write"],
  "*.{json,md,css,yml,yaml}": "prettier --write"
}
```

O `typecheck` **não** entra no pre-commit: o `tsc` olha o projeto inteiro e não dá para limitar aos arquivos staged sem perder erros entre arquivos. Ele fica no CI e na definição de pronto.

### `tsconfig.json` (novo; substitui `jsconfig.json`)

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true, // sai na etapa 8
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "types": ["node", "jest"],
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"],
      "infra/*": ["./infra/*"],
    },
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts",
  ],
  "exclude": ["node_modules", "coverage"],
}
```

Na etapa 1 o `next dev`/`next build` pode reescrever partes deste arquivo (ele ajusta `jsx`, `include` e `plugins`). Aceitar o que ele escrever, desde que `strict`, `types` e `paths` continuem como acima.

### `jest.config.ts`

Mesma estrutura de hoje, com:

- `testMatch`: `'<rootDir>/tests/unit/**/*.test.{js,ts}'` e `'<rootDir>/tests/integration/**/*.test.{js,ts}'` durante a migração; **só `.ts` na etapa 8**.
- `globalSetup`, `setupFiles`, `setupFilesAfterEnv`: apontam para os `.ts`.
- `collectCoverageFrom`: `['src/models/**/*.{js,ts}', 'src/lib/**/*.{js,ts}']` durante a migração; `['src/models/**/*.ts', 'src/lib/**/*.ts']` no final. **Se esquecer disso, a cobertura deixa de medir os arquivos migrados e o piso continua "passando" medindo nada.**
- `coverageThreshold`: sem mudança.

### `eslint.config.ts`

- Acrescentar `...nextTs` (`import nextTs from 'eslint-config-next/typescript'`) depois de `...nextVitals`.
- Regra de camadas: `files: ['src/**/*.{js,jsx,ts,tsx}']` durante a migração e `['src/**/*.{ts,tsx}']` no final. **Sem isso, um `.ts` em `src/components` importa o Prisma e o ESLint não reclama.**
- Novo bloco para views (`src/app/**` fora de `src/app/api/**`, `src/components/**`, `src/hooks/**`, `src/lib/**`): proibir também `@/models/*`, inclusive `import type`, com a mensagem "Telas usam os tipos de `@/types/api`, não os models.".
- `@typescript-eslint/no-explicit-any`: `error` em `src/` e `infra/`; `off` em `tests/`.
- `globalIgnores`: sem mudança (já ignora `next-env.d.ts` e `infra/prisma/generated/**`).

### CI (`.github/workflows/`)

- `ci.yml`, job **Lint e formatação**: novo passo `- run: npm run typecheck` depois de `npm run format:check`. Mantém os quatro checks obrigatórios da `main` com os mesmos nomes, então a proteção de branch não precisa mudar.
- `migrate.yml`: `npx prisma migrate deploy --config prisma.config.ts`.
- Vercel: nada a mudar no painel; ela roda o `vercel-build` do `package.json`. O `next build` passa a checar tipos, então um erro de tipo agora também quebra o deploy de Preview.

## Etapas

Cada etapa termina com **tudo verde** (`npm run test:coverage`, `npm run lint`, `npm run format:check` e, a partir da etapa 1, `npm run typecheck` e `npm run build`) e vira um ou dois commits (primeiro o `git mv`, depois as edições). Assim dá para parar em qualquer ponto e o `git bisect` continua útil.

### Etapa 0 — Linha de base

1. `git fetch && git switch -c chore/typescript origin/main`.
2. `npm run test:coverage` e anotar (vão no corpo do PR) três números: **total de testes**, **total de suítes** e a **cobertura de `src/models` e `src/lib`** (linhas/branches). Hoje são 38 arquivos de teste (30 integration + 8 unit).
3. `npm run lint`, `npm run format:check` e `npm run build` verdes.

Esses números são o critério de aceite da etapa 9: mesma contagem de testes, cobertura igual ou maior.

### Etapa 1 — Infraestrutura do TypeScript (nenhum arquivo de código muda)

1. `npm install -D typescript@~6.0.3 @types/node@^24 @types/react@^19 @types/react-dom@^19 jiti@^2.7.0`.
2. Criar `tsconfig.json` (acima) e apagar `jsconfig.json`.
3. `git mv next.config.mjs next.config.ts` e tipar com `NextConfig`.
4. `git mv prisma.config.js prisma.config.ts`; atualizar `vercel-build` e `migrate.yml`.
5. `git mv jest.config.mjs jest.config.ts`; globs com `{js,ts}`.
6. `git mv eslint.config.mjs eslint.config.ts`; acrescentar `nextTs` e os globs `{js,jsx,ts,tsx}`.
7. `git mv scripts/dev-stop.mjs scripts/dev-stop.ts`; anotar tipos (`run`, `listProcesses`, `cwdOf`, `signal`...) só com sintaxe apagável; atualizar `dev:stop`.
8. Criar o script `typecheck` e o passo no CI. Atualizar `lint-staged`.
9. Criar `src/types/api.ts` com os tipos de domínio (só tipos; ninguém usa ainda).
10. Verificar: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run dev:stop` (rodar contra um `npm run dev` de verdade) e `npx prisma migrate status --config prisma.config.ts`.

**Riscos desta etapa:**

- Jest não carregar o `jest.config.ts` (ESM/CJS). O Jest 30 tenta o import nativo primeiro (Node 24 tem `process.features.typescript`). Se falhar, plano B: manter `jest.config.mjs` e registrar o motivo aqui.
- ESLint não achar o `jiti`. Plano B: `eslint --flag unstable_native_nodejs_ts_config` no script `lint`, ou manter `eslint.config.mjs`.
- `next build` reescrever o `tsconfig.json`. Aceitar e reconferir `strict`/`types`/`paths`.

### Etapa 2 — `infra/`

Ordem por dependência: `errors` → `token` → `database` → `controller`.

| Arquivo               | O que tipar                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `infra/errors.ts`     | `PublicErrorOptions`, campos `action`/`statusCode`, `toJSON(): ApiErrorBody`. Subclasses com opções parciais. `cause?: unknown`.                                                                                                                                                                                                                                                                      |
| `infra/token.ts`      | `AuthUser` (exportado), `signAccessToken(user: AuthUser)`, `verifyAccessToken(token: string): Promise<AuthUser>`. O `payload` do `jwtVerify` vem como `JWTPayload`: validar que `sub`, `username`, `name` e `sid` são `string` antes de montar o `AuthUser` (hoje o código confia; se faltar campo, lançar o mesmo `UnauthorizedError` que já é lançado no `catch`, sem mudar a mensagem).            |
| `infra/database.ts`   | Tipo do `globalThis`; import de `./prisma/generated/client` sem extensão.                                                                                                                                                                                                                                                                                                                             |
| `infra/controller.ts` | `ApiContext<P>`, `requireUser(ctx)`, `onErrorHandler(error: unknown)`, `readJson(request: Request): Promise<unknown>`, `readCookie(request: Request, name: string): string \| undefined`, `sessionResponse(body: unknown, status: number, tokens: SessionTokens)`, `clearSessionCookies(response: NextResponse)`. Os handlers de erro com a assinatura que o `HandlerOptions` do next-connect espera. |

Nesta etapa os `route.js` ainda são JS e continuam usando `ctx.user`. O `requireUser` só passa a ser usado na etapa 4.

### Etapa 3 — `src/models/`

Ordem: `status` → `password` → `user` → `session` → `group` → `invite` → `task` (o `task` importa `findMembership` e `isValidUuid` de `group`).

Para cada model:

1. `git mv` para `.ts`.
2. Parâmetros: `user: AuthUser`, ids como `string`, corpo como `unknown`.
3. Schemas Zod continuam iguais; os tipos de entrada saem de `z.infer<typeof createSchema>`.
4. Objetos `select` com `as const satisfies Prisma.TaskSelect` (do client gerado), para o TS inferir o formato do resultado.
5. Formatadores (`formatTask`, equivalentes de grupo/convite/membro) com retorno explícito do tipo de `src/types/api.ts` (`TaskResource`, etc.). **É aqui que o contrato da API fica amarrado.**
6. Checagem de enums: `const _status: TaskStatus = '' as $Enums.TaskStatus` (ou `satisfies`), em um ponto só por enum, para o `typecheck` quebrar se o schema do Prisma e `src/types/api.ts` divergirem.
7. Rodar a suíte de integração do recurso e o `typecheck`.

Os testes de integração ainda são `.js` e chamam as rotas ainda `.js`, que chamam os models já `.ts`: o SWC resolve isso sem problema.

### Etapa 4 — Controllers (`src/app/api/v1/**/route.ts`) e `src/proxy.ts`

16 arquivos `route.js` + `src/proxy.js`.

1. `git mv` dos 16 `route.js` para `route.ts`.
2. `createEdgeRouter<Request, ApiContext<{ groupId: string }>>()` com os params de cada rota.
3. Handlers autenticados: `const user = controller.requireUser(ctx)` no lugar de `ctx.user`.
4. Manter o bloco `export { handler as GET, handler as POST, ... }` igual. Confirmar no `next build` que o validador de rotas do Next aceita a assinatura (é aqui que o `RouteContext` é conferido).
5. `src/proxy.ts`: `proxy(request: NextRequest)`; `config` com `satisfies` do tipo de config do proxy (se o Next exportar um; senão, sem anotação).
6. `src/app/manifest.ts`: retorno `MetadataRoute.Manifest`.

### Etapa 5 — `src/lib/` e `src/hooks/`

| Arquivo                                               | O que tipar                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/api.ts`                                      | `ApiResult<T>`, `apiFetch<T>`, `refreshSession(): Promise<boolean>`. `NETWORK_ERROR`/`UNEXPECTED_ERROR` como `ApiErrorBody`. Web Locks (`navigator.locks`) já tem tipo no `lib.dom`.                                                                                                                                                           |
| `src/lib/tasks.ts`                                    | `STATUS_LABELS` e afins com `satisfies Record<TaskStatus, string>` (e `Record<TaskStatus, LabelProps['variant']>` para as variantes do Primer). `parseStatusFilter(value: string \| null): TaskStatus`. Demais helpers com `Task`, `TaskAssignee`, `CurrentUser`. **Manter as guardas defensivas como estão** (ver seção de testes obsoletos). |
| `src/lib/navigation.ts`                               | `BrowserLike` local; `TABS` com `as const`; `isTabActive(pathname: string \| null \| undefined, href: string)` mantendo a assinatura larga que o teste usa.                                                                                                                                                                                    |
| `src/lib/safe-redirect.ts`, `session-storage-keys.ts` | Tipos simples.                                                                                                                                                                                                                                                                                                                                 |
| `src/lib/validation/*.ts`                             | Tipos `FieldErrors<K>` e `ValidationResult<D, K>`. Parâmetro `values` tipado de forma larga (`Partial<Record<campo, unknown>>`) para **manter o comportamento atual** com valores ausentes ou não-string.                                                                                                                                      |
| `src/hooks/*.ts`                                      | União discriminada de estado e tipo de retorno exportado. `useUser` tipa o contexto do `UserProvider` (`createContext<UserContextValue \| null>`).                                                                                                                                                                                             |

### Etapa 6 — Componentes, telas e layouts (`.jsx` → `.tsx`)

39 arquivos. Ordem: `src/components/ui/` (8, sem dependência de domínio) → `src/components/features/` (18) → `src/app/**` (13 `page`/`layout`).

- `git mv` em lote por pasta, depois um commit por pasta com as tipagens.
- Eventos: `ChangeEvent<HTMLInputElement>`, `FormEvent<HTMLFormElement>`.
- Refs: `useRef<HTMLInputElement>(null)`.
- `FormField`, `TextareaField`, `PasswordField` repassam props do Primer: usar `ComponentProps<typeof TextInput>`.
- `UserProvider`: tipar o valor do contexto.
- `src/app/layout.tsx`: `metadata: Metadata`, `viewport: Viewport`.
- `src/app/(app)/tasks/[taskId]/*`: hoje leem o id com `useParams()`; tipar como `useParams<{ taskId: string }>()`.
- Validar no navegador (regra do AGENTS.md para telas): login, cadastro, lista com filtros, criar, detalhe, mudar status, editar, apagar, grupo, perfil e o fluxo de `/refresh`.

### Etapa 7 — Testes (`tests/**/*.js` → `.ts`)

38 arquivos de teste + `tests/orchestrator.js` + 3 arquivos de setup.

1. `tests/integration/setup-env.ts`, `global-setup.ts` (import sem `.js`), `disconnect-prisma.ts`.
2. `tests/orchestrator.ts`: parâmetros com tipos do client do Prisma (`Prisma.TaskCreateInput` etc.); `createUser` devolve `User & { password: string }`.
3. Testes de integração (30): só tipagem. O padrão `POST(new Request(...), { params: Promise.resolve({ groupId }) })` já é compatível com `ApiContext`. `await response.json()` devolve `any`; está tudo bem nos testes.
4. Testes unitários (8). Pontos com ajuste além de anotação:
   - `tests/unit/lib/api.test.ts`: `global.fetch = jest.fn(...)` vira `globalThis.fetch = jest.fn(...) as unknown as typeof fetch`; `delete global.fetch` vira `Reflect.deleteProperty(globalThis, 'fetch')`. Mesmo comportamento.
   - `tests/unit/lib/navigation.test.ts`: os objetos falsos de `window` passam a satisfazer `BrowserLike` sem `as`.
   - Testes que passam `null`, `undefined` ou número de propósito para funções tipadas (ver tabela abaixo): **manter o caso** e marcar a linha com `// @ts-expect-error entrada inválida de propósito: <motivo>`. Assim o teste continua igual em runtime e, se um dia o tipo aceitar esse valor, o `@ts-expect-error` avisa.
5. **Nenhum `describe`/`test` é removido, renomeado ou tem asserção alterada nesta etapa.**
6. Conferir: o total de testes bate com a linha de base da etapa 0.

### Etapa 8 — Fechar a migração

1. `allowJs: false` (ou remover).
2. Globs do Jest, `collectCoverageFrom` e regra de camadas do ESLint só com `ts`/`tsx`.
3. `git ls-files | grep -E '\.(js|jsx|mjs|cjs)$' | grep -v -e infra/prisma/migrations -e infra/prisma/generated` deve sair **vazio**. (`infra/prisma/generated` é gerado e ignorado; `migrations` só tem SQL.)
4. `@typescript-eslint/no-explicit-any` em `error` fora de `tests/`.

### Etapa 9 — Docs, skills e verificação final

**Docs a atualizar** (26 menções a `.js`/`.jsx` nas skills, além do `AGENTS.md` e de `docs/`):

| Arquivo                                   | Mudança                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`                               | Stack ("TypeScript"); tabela de comandos com `typecheck`; exemplo de controller em TS com `ApiContext` e `requireUser`; Convenções → extensões (`.tsx` com JSX, `.ts` no resto), testes `<metodo>.test.ts`, tipos de domínio em `src/types/api.ts`; Definição de pronto e Regras de trabalho com `npm run typecheck`; menções a `route.js`, `proxy.js`, `jest.config.mjs`, `src/lib/api.js`, `src/hooks/useUser.js`. |
| `.agents/skills/criar-endpoint/SKILL.md`  | `route.ts`, `src/models/<recurso>.ts`, input `unknown` + `z.infer`, `requireUser`, retorno tipado com `src/types/api.ts`, testes `.test.ts`, regra de camadas citando `.ts`/`.tsx`.                                                                                                                                                                                                                                  |
| `.agents/skills/criar-tela/SKILL.md`      | `page.tsx`, componentes `.tsx`, hooks `.ts`, `apiFetch<T>`, tipos de `@/types/api`, `PageProps`/`LayoutProps`, `src/app/manifest.ts`.                                                                                                                                                                                                                                                                                |
| `.agents/skills/escrever-testes/SKILL.md` | Caminhos `.test.ts`, `tests/orchestrator.ts`, `setup-env.ts`, uso de `@ts-expect-error` para entradas inválidas de propósito.                                                                                                                                                                                                                                                                                        |
| `.agents/skills/alterar-banco/SKILL.md`   | Models/rotas `.ts`, `prisma.config.ts`, e o passo novo: mudou enum ou campo público → atualizar `src/types/api.ts` (o `typecheck` acusa).                                                                                                                                                                                                                                                                            |
| `docs/arquitetura.md`                     | Caminhos `.ts`; seção curta sobre `src/types/api.ts` e o fluxo de tipos model → JSON → front.                                                                                                                                                                                                                                                                                                                        |
| `docs/deploy.md`                          | `prisma.config.ts` no `vercel-build`; `typecheck` no job de lint; `next build` checando tipos.                                                                                                                                                                                                                                                                                                                       |
| `docs/design.md`                          | `src/app/layout.tsx`, `src/app/manifest.ts`.                                                                                                                                                                                                                                                                                                                                                                         |
| `docs/skills.md`                          | Descrição do `criar-endpoint` (`route.ts`).                                                                                                                                                                                                                                                                                                                                                                          |
| `README.md`                               | Se citar extensões ou comandos.                                                                                                                                                                                                                                                                                                                                                                                      |

Lembrete do AGENTS.md: editar skills **só em `.agents/skills/`**, nunca em `.claude/skills/`.

**Verificação final** (critério de pronto do PR):

1. `npm run test:coverage`: **mesmo número de testes e suítes da etapa 0**, todos passando, cobertura de `src/models` e `src/lib` igual ou maior.
2. `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build`.
3. `npm run dev:stop` funcionando com o `.ts`.
4. Teste manual no navegador (lista da etapa 6), incluindo o PWA instalado e um 401 forçado (apagar o cookie `access_token`) para ver o refresh automático.
5. Preview da Vercel sobe e aplica migrations (`prisma.config.ts`).

## Testes que o TypeScript torna obsoletos

Nenhum teste de integração fica obsoleto: o corpo das requisições vem de fora como JSON e o TypeScript não checa nada em runtime. Os testes que enviam tipo errado (`title: 123`, campos faltando) e esperam 400 continuam sendo a única garantia de que o Zod barra isso. O mesmo vale para os testes que conferem o formato do JSON de resposta.

Os candidatos estão todos nos testes unitários de `src/lib`. Neles a entrada vem do nosso próprio código (estado do formulário, `usePathname`, `user.id`), e com as funções tipadas o TS impede a chamada inválida antes do teste rodar.

| #   | Teste                                                                                              | Arquivo                                | Por que fica obsoleto                                                                                                                                                                                                                                   | Recomendação                                                                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `cobre todos os valores dos enums de status` / `... de prioridade`                                 | `tests/unit/lib/tasks.test`            | O nome diz o objetivo: garantir que nenhum valor do enum ficou sem rótulo. `satisfies Record<TaskStatus, string>` garante isso na compilação, e o enum vem amarrado ao Prisma. O que sobra é conferir o texto exato dos rótulos, que é cópia do código. | **Remover.** Não afeta cobertura (são constantes).                                                                                                                                                                            |
| 2   | `sameIds` → `trata valores que não são lista como lista vazia`                                     | `tests/unit/lib/tasks.test`            | O único chamador (`TaskForm`) passa dois `string[]` que nunca são nulos. Com `sameIds(a: string[], b: string[])`, `undefined`/`null` não compilam.                                                                                                      | **Remover o teste e as guardas `Array.isArray`** de `sameIds`, juntos. Remover só o teste derruba a cobertura de branches de `src/lib`.                                                                                       |
| 3   | `filterMine` → `não quebra com lista vazia ou userId ausente` (só os casos `null`)                 | `tests/unit/lib/tasks.test`            | `tasks` sai do estado do `useTasks`, que começa em `[]`; `userId` é `user.id`, sempre `string` ali (`src/app/(app)/page`). O caso `filterMine([], 'u1')` continua válido.                                                                               | **Remover os dois casos com `null`**, manter o de lista vazia, e remover as guardas correspondentes. A guarda `Array.isArray(task.assignees)` continua: o teste usa tarefa sem `assignees` (`id: '5'`); essa decide-se junto. |
| 4   | `isTabActive` → `retorna false quando pathname é nulo, indefinido ou vazio` (`null` e `undefined`) | `tests/unit/lib/navigation.test`       | Neste Next, `usePathname(): string`. O único chamador é `BottomNav`. O caso `''` continua válido.                                                                                                                                                       | **Remover os casos `null`/`undefined`**, manter `''`, estreitar o parâmetro para `string`. A guarda `if (!pathname)` continua por causa do `''`.                                                                              |
| 5   | `validateCreateGroup` → `não quebra com valores ausentes ou não-string`                            | `tests/unit/lib/validation/group.test` | Os valores vêm do estado controlado do `CreateGroupForm` (sempre `string`). `description: 123` e `validateCreateGroup()` sem argumento não compilam se `values` for tipado como o formulário.                                                           | **Remover junto com o `asString` e o default `= {}`**, tipando `values` como `{ name: string; description: string }`.                                                                                                         |
| 6   | `validateTaskForm` → `não quebra com valores ausentes ou não-string`                               | `tests/unit/lib/validation/task.test`  | Mesmo caso: o `TaskForm` sempre passa strings e `assigneeIds: string[]` (vindo de `taskToFormValues`).                                                                                                                                                  | **Remover junto com o `asString` e os fallbacks**, tipando `values` como `TaskFormValues`.                                                                                                                                    |
| 7   | `validateSignup` → `trata campos ausentes ou só com espaços como vazios` (só a parte "ausentes")   | `tests/unit/lib/validation/user.test`  | `email` e `password` ausentes no objeto não compilam com `values` tipado. A parte "só com espaços" (`'   '`) continua sendo regra de verdade.                                                                                                           | **Ajustar o teste** para passar os quatro campos (dois só com espaços, dois vazios) em vez de remover. Mantém o que importa.                                                                                                  |

**Continuam necessários (parecem defensivos, mas não são):**

- `canManageTask` com `task`/`user` nulos ou `membership: null`: `useTask` e `useUser` têm estados em que a tarefa ou o grupo ainda não existem, e `membership` é `null` de verdade para quem não tem grupo.
- `taskToFormValues` com `description`/`dueDate` nulos: a API devolve `null` nesses campos.
- `parseStatusFilter`: a entrada é a query string (`?status=`), que vem do usuário.
- `formatDueDate`/`formatDateTime` com valores inválidos: `dueDate` é `null` na API e a string pode estar malformada.
- `validateTaskForm` → `exporta constantes de limite iguais às do model`: confere **valores** (120, 1000), não tipos. O TS não pega divergência de número.
- `proxy.test` e `api.test`: comportamento em runtime (cookies, redirecionamento, renovação de sessão).

**Como aplicar:** a migração (etapas 0–9) **não remove nada**; os casos acima ficam com `// @ts-expect-error` e o total de testes bate com a linha de base. As remoções (itens 1–6) e o ajuste (item 7) entram num **commit separado no fim**, só depois de aprovação, junto com as guardas defensivas que deixam de ser alcançáveis, e com `npm run test:coverage` rodado de novo para confirmar que o piso continua atendido.

## Riscos e como tratar

| Risco                                                                         | Tratamento                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next dev` instalar TypeScript 7 sozinho ao ver o primeiro `.ts`              | Instalar `typescript@~6.0.3` na etapa 1, antes de renomear qualquer arquivo.                                                                                  |
| Cobertura "passando" sem medir os arquivos migrados                           | Globs `{js,ts}` desde a etapa 1; comparar o relatório com a linha de base a cada etapa (o número de arquivos medidos não pode cair).                          |
| Regra de camadas do ESLint deixando de valer para `.ts`                       | Globs atualizados na etapa 1; teste manual: importar `infra/database` num componente `.tsx` e ver o `npm run lint` falhar.                                    |
| Validador de rotas do Next rejeitar a assinatura do `handler` do next-connect | Testar com a primeira rota migrada (`status`) e rodar `next build` antes de migrar as outras 15. Se rejeitar, ajustar `ApiContext` uma vez e replicar.        |
| `tsc` no CI sem `next-env.d.ts` e sem tipos de rota                           | `typecheck` = `next typegen && tsc --noEmit`.                                                                                                                 |
| Tipos do client do Prisma pesados demais para o `tsc`                         | Medir o tempo do `typecheck`; `incremental: true` já ajuda localmente. Se passar de ~60 s no CI, avaliar `skipLibCheck` (já ligado) e cache do `tsbuildinfo`. |
| Migração longa conflitando com PRs de feature em paralelo                     | Fazer em sequência curta e avisar antes; enquanto houver `allowJs`, PRs de feature em `.js` continuam funcionando.                                            |
| Banco de teste compartilhado                                                  | Rodar os testes só nesta branch, nunca em paralelo com outro worktree (regra do AGENTS.md). Em worktree, copiar o `.env`.                                     |

## Entrega

- Uma branch (`chore/typescript`), commits por etapa (renomeação separada de edição), um PR com a linha de base e a comparação final de testes e cobertura no corpo.
- Alternativa, se o PR ficar grande demais para revisar: um PR com as etapas 0–2 (infra + `infra/`), outro com 3–4 (backend), outro com 5–7 (front + testes) e o último com 8–9. O `allowJs` permite isso sem quebrar a `main` no meio.
- Commit, push e PR só quando o usuário pedir.
