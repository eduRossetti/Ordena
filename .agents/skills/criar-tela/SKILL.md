---
name: criar-tela
description: Cria telas e componentes React do Ordena (PWA mobile-first) que consomem a API. Use ao adicionar páginas em src/app ou componentes em src/components.
---

# Criar tela

## Princípios

- **Mobile-first**: projete para ~375px; use componentes de layout do Primer (`Stack`) e, quando precisar de CSS próprio, crie um `*.module.css` usando apenas tokens do Primer (`var(--bgColor-*)`, `var(--fgColor-*)`, `var(--borderColor-*)`, `var(--base-size-*)`), nunca valores hex. Alvos de toque ≥ 44px, `min-height: 100dvh` em vez de `100vh`, respeitar áreas seguras quando houver barra fixa.
- **GitHub Primer (`@primer/react`) em tema escuro fixo**: siga `docs/design.md`. Prefira componentes prontos (`Stack`, `Heading`, `Text`, `Button`, `LinkButton`, `Link`, `Banner`…) e ícones de `@primer/octicons-react`.
- Feel de app: navegação por barra inferior, estados de carregando/vazio/erro em toda lista, sem scroll horizontal.
- Textos em **pt-BR**.
- **Dados só via API**: telas nunca importam models nem Prisma (nem `import type`; use os tipos de `@/types/api`). Chame a API com `apiFetch<T>` de `src/lib/api.ts` (no navegador, em componente `'use client'` ou hook): devolve `{ ok: true, status, data }` ou `{ ok: false, status, error }`, com `error` = `ApiErrorBody` (`{ name, message, action, statusCode }`; falha de rede vira `NetworkError`). Não lança, exceto `AbortError`.

## Passos

1. Rota: `src/app/(app)/<caminho>/page.tsx` (área logada) ou `(auth)/` (login/cadastro). A área logada `(app)` já traz `UserProvider`, o container mobile (`max-width: 28rem` + padding inferior da barra) e a `BottomNav` (Tarefas `/`, Grupo `/group`, Perfil `/profile`) em `src/app/(app)/layout.tsx` — não recrie a barra nas páginas.
2. Todo arquivo com JSX é `.tsx` (componentes, `page`, `layout`); `.ts` fica para código sem JSX (hooks, lib, models, `route.ts`, `manifest.ts`). Wrappers genéricos sobre o Primer ficam em `src/components/ui/` (`FormField`, `PasswordField`, `TextareaField`, `StatusBanner`, `PageHeader`, `LoadingState`, `EmptyState`, `ErrorState`); componentes de domínio ficam em `src/components/features/` (`SignupForm`, `LoginForm`, `UserProvider`, `BottomNav`, `TasksHeader`, `NotificationBell`, `WelcomeState`, `CreateGroupForm`, `TaskForm` (criar/editar), `AssigneePicker`, `GroupTasks`, `TaskFilters`, `TaskList`, `TaskCard`, `TaskDetail`, `TaskStatusButton`, `TaskManageActions`, `MemberList`).
3. Dados da pessoa logada: leia com `useUser()` de `src/hooks/useUser.ts` (`{ status, user, error, reload }`). **Não** chame `GET /user` por conta própria na tela. Depois de mutações que mudam o `membership` (criar grupo, aceitar convite, sair do grupo), chame `await reload()` para atualizar o contexto antes de navegar.
4. Estados de tela: use `LoadingState`, `EmptyState` e `ErrorState` (passando `error` e `onRetry`, ou `children` para ações customizadas como "Voltar para a lista") de `src/components/ui/` para manter consistência visual e acessibilidade.
5. Filtros de lista: mantenha o estado na URL (lendo com `useSearchParams` dentro de `<Suspense>` para não quebrar o `next build`, e escrevendo com `router.replace(..., { scroll: false })` para não empilhar histórico e preservar os filtros ao voltar de uma tela de detalhe).
6. Componentes que usam estado/efeitos/eventos levam `'use client'`; mantenha-os pequenos e empurre o `'use client'` para as folhas.
7. Lógica de fetch/estado reutilizável vai para `src/hooks/` (`useTasks(groupId, { status })`, `useTask(groupId, taskId)`, `useGroupMembers(groupId)`).
8. Trate a resposta de erro (`!result.ok`): mostre `message` e `action` ao usuário; decida o fluxo por `name` (ex.: `UnauthorizedError` → login).
9. Neste Next, `params`/`searchParams` são Promises (em Server Components, `await` com `PageProps<'/...'>`/`LayoutProps<'/...'>`; em Client Components, `use()` ou `useParams<{ ... }>()`). Em dúvida, consulte `node_modules/next/dist/docs/`.
10. `npm run lint && npm run typecheck && npm run format`.

## Rotas protegidas

- Toda tela exige sessão: `src/proxy.ts` redireciona para `/login` quem não tem JWT de acesso válido. Só `/login`, `/signup` e `/refresh` são públicas (`PUBLIC_PATHS`); não crie checagem de sessão por tela.
- Sessão vencida é renovada sozinha: o proxy leva a `/refresh` e `apiFetch` renova e repete a chamada ao receber 401 (nunca chame `/sessions/refresh` na mão; use `refreshSession` de `src/lib/api.ts`, que evita renovações simultâneas, pois o refresh token rotaciona e reuso derruba as sessões).
- Se `apiFetch` ainda devolver 401 (renovação falhou), faça `router.replace('/login')`.
- O proxy só autentica; "sem permissão" (403) é tratado por tela/model, não aqui.

## Formulários

- `onSubmit` com estado controlado e `noValidate`. Evite `<form action>`/`useActionState`: o React 19 reseta campos não controlados após a action e a pessoa perde o que digitou num erro.
- Valide antes de enviar com as regras do model espelhadas em `src/lib/validation/<recurso>.ts` (função pura + teste em `tests/unit/lib/`), erro embaixo do campo e foco no primeiro inválido. Erro da API vai num `StatusBanner` no topo do form, com foco nele.
- Use `FormField`, `PasswordField`, `TextareaField` e `StatusBanner` de `src/components/ui/`, e `Button`/`LinkButton`/`Link`/`Stack` direto de `@primer/react`.
- Campos de data: use `FormField type="date"`, enviando `YYYY-MM-DD` (ou `null` se vazio). Como o backend interpreta `YYYY-MM-DD` como meia-noite UTC, use `formatDueDate` (UTC) de `src/lib/tasks.ts` para datas de entrega e `formatDateTime` (fuso local do aparelho) para timestamps como `createdAt` e `completedAt`.

## Regras

- Permissões na interface: use helpers puros como `canManageTask(task, user)` (`src/lib/tasks.ts`) para ocultar ações não permitidas; a API continua sendo a fonte da verdade, então trate sempre 403 exibindo `message`/`action` e chamando `reload()` do `useUser()`.
- Ações destrutivas: use `Button variant="danger"` acompanhado de `ConfirmationDialog` do Primer (`confirmButtonType="danger"`, que foca em "Cancelar" por padrão) e proteja o envio contra clique duplo com um `ref`.
- Acessibilidade: `label` em inputs, `aria-*` em ícones-botão, contraste suficiente, foco visível no teclado.
- Metadata/viewport do PWA ficam em `src/app/layout.tsx` e `src/app/manifest.ts` (tema escuro fixo `#0d1117`).
