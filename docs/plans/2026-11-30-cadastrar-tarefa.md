# Plano — Cadastrar nova tarefa

- **Issue:** [#13 — Cadastrar nova tarefa](https://github.com/eduRossetti/Ordena/issues/13)
- **Branch:** `feat/cadastrar-tarefa`, criada a partir de `feat/listar-tarefas`.
- **Depende de:** #10, que já está na `main`, e #12 (lista de tarefas), implementada em `feat/listar-tarefas` (commit `a19a1bc`) mas ainda **sem PR nem merge**. Ou abrimos e mergeamos o PR da #12 antes, e a branch sai da `main`, ou a branch nasce de `feat/listar-tarefas` e o PR da #13 só é aberto depois do merge da #12, com rebase na `main`.

## Objetivo

Quem tem grupo toca em **"+"** na tela Tarefas (`/`), preenche o formulário de nova tarefa em `/tasks/new` (título, descrição, prioridade, data de entrega e responsáveis) e salva com `POST /api/v1/groups/:groupId/tasks`. A tarefa nasce "A fazer", e a pessoa volta à lista com a tarefa nova no topo.

## O que já existe (não precisa de backend novo)

| Peça                                                     | Situação                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /groups/:groupId/tasks` → `task.create(user, ...)` | Pronto. `createSchema` em `src/models/task.js`: título com `trim`, de 1 a 120; descrição com `trim`, até 1000, vazia vira `null`; prioridade com padrão `MEDIUM`; status com padrão `TODO`; `dueDate` como string parseável ou `null`; `assigneeIds` como UUIDs sem duplicatas. |
| Checagem de responsáveis                                 | `assertAssigneesAreMembers` devolve 400 `ValidationError` ("Só é possível atribuir tarefas a membros do grupo." / "Escolha apenas pessoas que participam do grupo."). É o caso "responsável que saiu do grupo" da issue.                                                        |
| Permissão                                                | Qualquer membro cria (`findMembership`); quem não é membro recebe 404.                                                                                                                                                                                                          |
| Testes do POST                                           | Em `tests/integration/api/v1/groups/[groupId]/tasks/post.test.js`: 201 com os padrões, 201 completo com vários responsáveis, 400 para não membro, 400 para título, prioridade e data inválidos, 404 e 401.                                                                      |
| `GET /groups/:groupId/members`                           | Pronto (`group.findMembers`). Devolve `[{ userId, username, name, role, joinedAt }]` ordenado por papel e entrada no grupo.                                                                                                                                                     |
| Lista e ordem                                            | `useTasks` busca ao montar, e o GET ordena por `createdAt desc, id desc`. Ao voltar para `/`, a tarefa nova aparece no topo sem cache para invalidar.                                                                                                                           |
| Aba ativa                                                | `isTabActive` em `src/lib/navigation.js` já trata `/tasks/*` como Tarefas, e `/tasks/new` entra nessa regra.                                                                                                                                                                    |
| Formulário de referência                                 | `CreateGroupForm` com `src/lib/validation/group.js` e `tests/unit/lib/validation/group.test.js`. O formulário novo segue o mesmo padrão.                                                                                                                                        |
| Wrappers                                                 | `FormField`, `TextareaField` (com contador), `StatusBanner`, `PageHeader`, `LoadingState`, `EmptyState`, `ErrorState`, além de `PRIORITY_LABELS` em `src/lib/tasks.js`.                                                                                                         |

## Decisões

| Tema                                   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Onde fica o "+"                        | No `PageHeader` de Tarefas, ao lado do sino: `IconButton`/`LinkButton` só com ícone (`PlusIcon`), `aria-label="Nova tarefa"`, 44px e `href="/tasks/new"`. `TasksHeader` ganha a prop `canCreate` e só mostra o "+" quando há grupo, porque sem grupo não há onde criar. Descartamos o FAB porque disputaria espaço com a `BottomNav` fixa e com a área segura.                                                                                                                                                     |
| Rota                                   | `src/app/(app)/tasks/new/page.jsx`. O segmento estático `new` tem prioridade sobre `[taskId]` no App Router; confirmar isso na doc do Next 16 (etapa 1). É uma tela cheia, como `/group/new`.                                                                                                                                                                                                                                                                                                                      |
| Sem grupo / carregando em `/tasks/new` | A página lê `useUser()`. Em `loading` mostra `LoadingState`, em `error` mostra `ErrorState` com `reload`, e sem `membership` mostra `WelcomeState`, o mesmo comportamento de `/`. Assim não é preciso redirecionar.                                                                                                                                                                                                                                                                                                |
| Membros                                | Novo hook `useGroupMembers(groupId)` em `src/hooks/` (padrão do `useTasks`: `AbortController`, `{ status, members, error, reload }` e 401 leva a `/login`). Ele será reaproveitado pela #14 (tela Grupo).                                                                                                                                                                                                                                                                                                          |
| Falha ao carregar membros              | Só a seção "Responsáveis" mostra o erro (`ErrorState` compacto com "Tentar de novo"). O resto do formulário continua usável, e dá para salvar sem responsáveis, que é permitido. Enquanto os membros carregam, a seção mostra o `LoadingState`.                                                                                                                                                                                                                                                                    |
| Campo de responsáveis                  | `CheckboxGroup` do Primer com um `Checkbox` por membro. O rótulo é o nome e, abaixo, `@username` (o nome pode se repetir; o username é único). A pessoa logada aparece com "(você)". A ordem é a da API. O CSS Module garante linha de ≥ 44px. A lista é curta (um grupo pequeno), então não precisa de busca nem de `SelectPanel`.                                                                                                                                                                                |
| Campo de prioridade                    | `RadioGroup` com `Radio` Baixa, Média e Alta (rótulos de `PRIORITY_LABELS`), Média marcada por padrão e alvos de ≥ 44px. Preferimos `RadioGroup` ao `SegmentedControl` pela semântica nativa de formulário e pela leitura em leitor de tela.                                                                                                                                                                                                                                                                       |
| Data de entrega                        | `FormField type="date"`, que abre o seletor nativo do celular. O valor `YYYY-MM-DD` é enviado como está; vazio vai como `null`. **Atenção ao fuso:** o backend faz `new Date('2026-12-05')`, que é meia-noite **UTC**, e o campo é `DateTime`. Quem exibir a data no futuro (#17) deve formatar com `timeZone: 'UTC'` para não mostrar o dia anterior no Brasil. Isso fica registrado no comentário de `validation/task.js` e em `docs/arquitetura.md`. Datas passadas são aceitas, porque o backend não bloqueia. |
| Status                                 | O formulário não tem campo de status e não envia `status`, então o backend aplica o padrão `TODO`. A regra da issue "nasce como A fazer" fica garantida no servidor.                                                                                                                                                                                                                                                                                                                                               |
| Validação no navegador                 | `src/lib/validation/task.js` com `validateCreateTask(values)`, que devolve `{ data, fieldErrors }` e espelha `createSchema` (mesmas mensagens, mesmo `trim`, descrição vazia vira `null`, prioridade com padrão `MEDIUM`, data inválida vira erro, `assigneeIds` sem duplicatas). Constantes exportadas: `TASK_TITLE_MAX_LENGTH = 120` e `TASK_DESCRIPTION_MAX_LENGTH = 1000`. Teste unitário obrigatório pela issue.                                                                                              |
| Depois de salvar                       | `router.replace('/')`, que volta à lista sem filtros. Com `?status=DONE` ou `?mine=1`, a tarefa nova (TODO, talvez sem a pessoa como responsável) não apareceria. Voltar ao filtro padrão garante o critério "volta à lista com a tarefa no topo", e `replace` impede que o "voltar" reabra o formulário.                                                                                                                                                                                                          |
| Erros da API                           | `StatusBanner` crítico no topo, com foco e com `message` + `action` (como no `CreateGroupForm`), sem limpar os campos. Num 400 de responsável fora do grupo, chamamos também `members.reload()` para a lista refletir quem ainda está no grupo. Num 404 (a pessoa saiu do grupo noutra aba), banner e `useUser().reload()` em segundo plano. Num 401 ainda devolvido pelo `apiFetch`, `router.replace('/login')`.                                                                                                  |
| Cancelar                               | Botão "Cancelar" (`invisible`, `large`, `block`) que faz `router.back()`, com `/` como alternativa, igual ao `CreateGroupForm`.                                                                                                                                                                                                                                                                                                                                                                                    |
| Envio duplo                            | `pending` bloqueia um novo `submit`. O botão "Criar tarefa" fica `loading`, com `loadingAnnouncement="Criando tarefa"`.                                                                                                                                                                                                                                                                                                                                                                                            |

## Arquivos

### Novos

| Arquivo                                                      | Tipo       | Responsabilidade                                                                                                                                                                                      |
| ------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/validation/task.js`                                 | Lib (pura) | `validateCreateTask(values)` e as constantes de limite, espelhando `createSchema` de `src/models/task.js`.                                                                                            |
| `tests/unit/lib/validation/task.test.js`                     | Teste unit | Casos da etapa 2.                                                                                                                                                                                     |
| `src/hooks/useGroupMembers.js`                               | Hook       | `GET /groups/:groupId/members`, que devolve `{ status, members, error, reload }`.                                                                                                                     |
| `src/components/features/AssigneePicker.jsx` + `.module.css` | Client     | `CheckboxGroup` de membros (nome, `@username`, "(você)") com estados de carregando e erro na própria seção. Recebe `members`, `value` (ids), `onChange`, `currentUserId` e `error`.                   |
| `src/components/features/CreateTaskForm.jsx` + `.module.css` | Client     | Formulário controlado (`noValidate`), validado com `validateCreateTask`, com foco no primeiro campo inválido, `POST /groups/:groupId/tasks`, banner de erro com foco e `router.replace('/')`.         |
| `src/app/(app)/tasks/new/page.jsx`                           | Página     | `PageHeader` "Nova tarefa", as guardas de `useUser()` e o `CreateTaskForm groupId userId`. `metadata` não funciona aqui porque a página é client; se precisar de título, usar um `layout.jsx` server. |

### Alterados

| Arquivo                                    | Mudança                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/features/TasksHeader.jsx`  | Prop `canCreate` e o botão "+" (`PlusIcon`, `aria-label="Nova tarefa"`, 44px) antes do sino.                                                                                                                                                                           |
| `src/app/(app)/page.jsx`                   | `<TasksHeader canCreate={Boolean(groupId)} />`.                                                                                                                                                                                                                        |
| `tests/unit/lib/navigation.test.js`        | Caso explícito: `/tasks/new` ativa a aba Tarefas.                                                                                                                                                                                                                      |
| `tests/integration/.../tasks/post.test.js` | Testes de reforço dos limites que o front espelha: título com 121 caracteres e descrição com 1001 dão 400, título com 120 dá 201, e `dueDate: 'YYYY-MM-DD'` é aceito e devolvido como meia-noite UTC. Eles devem passar logo de cara, porque só documentam o contrato. |
| `AGENTS.md`                                | Domínio/Telas: botão "+" no `TasksHeader` e `/tasks/new` (`CreateTaskForm`).                                                                                                                                                                                           |
| `.agents/skills/criar-tela/SKILL.md`       | Lista de componentes (`CreateTaskForm`, `AssigneePicker`), o hook `useGroupMembers` e uma regra curta sobre campos de data (`type="date"`, valor `YYYY-MM-DD`, exibir em UTC).                                                                                         |
| `docs/arquitetura.md`                      | Nota na linha de `tasks`: `due_date` guarda meia-noite UTC do dia escolhido.                                                                                                                                                                                           |
| `docs/design.md`                           | Se for preciso, ajuste de 44px/16px para `Checkbox`/`Radio` e para o input de data, na mesma linha do aviso dos campos no celular.                                                                                                                                     |

## Etapas

Cada etapa termina com `npm run lint` e `npm run format` limpos. TDD é obrigatório na lógica pura (validação); as telas são validadas com lint e no navegador (AGENTS.md).

1. **Leitura prévia (Next 16 / Primer 38).** Conferir em `node_modules/next/dist/docs/01-app/` a precedência de segmento estático sobre dinâmico (`tasks/new` contra `tasks/[taskId]`) e `useRouter().replace`. No Primer, conferir a API de `CheckboxGroup`, `RadioGroup` (`name`, `onChange`, `FormControl.Caption` por opção), `IconButton`/`LinkButton` com `icon` e o `TextInput type="date"`.
2. **Validação (TDD).** Escrever `tests/unit/lib/validation/task.test.js` falhando:
   - título vazio ou só com espaços dá "Informe o título da tarefa.";
   - título com 121 caracteres dá "O título da tarefa deve ter no máximo 120 caracteres."; com 120, passa; espaços nas pontas são removidos;
   - descrição ausente ou vazia dá `data.description === null`; com 1001 caracteres dá "A descrição deve ter no máximo 1000 caracteres."; com 1000, passa;
   - prioridade ausente vira `MEDIUM`; um valor fora de LOW/MEDIUM/HIGH dá "Informe uma prioridade válida (LOW, MEDIUM ou HIGH).";
   - data vazia vira `null`; `'2026-12-05'` passa como string; `'2026-13-40'` ou `'abc'` dá "Informe uma data válida.";
   - `assigneeIds` ausente vira `[]`; ids repetidos são removidos;
   - valores que não são string (`undefined`, `null`) não quebram.
     Implementar `src/lib/validation/task.js` até os testes passarem (`npm run test:unit`).
3. **Reforço do contrato no backend.** Adicionar os casos de limite e de `dueDate` em `post.test.js` e rodar `npm run test:integration`. Se algum falhar, é bug no model: corrigir com TDD antes de seguir.
4. **`useGroupMembers`.** Criar o hook seguindo o `useTasks`, sem filtros.
5. **Botão "+".** Alterar `TasksHeader` e `(app)/page.jsx` e incluir o caso `/tasks/new` em `navigation.test.js`.
6. **`AssigneePicker`.** Componente e CSS, com os estados de carregando, erro (com "Tentar de novo"), lista vazia (impossível na prática, porque o próprio usuário é membro, mas sem quebrar) e alvos de ≥ 44px.
7. **Formulário e tela.** `CreateTaskForm` (baseado no `CreateGroupForm`) e `src/app/(app)/tasks/new/page.jsx`. Campos, em ordem:
   - "Título", com `autoCapitalize="sentences"` e a dica "Até 120 caracteres.";
   - "Descrição (opcional)", com `TextareaField` e contador `N/1000`;
   - "Prioridade", com `RadioGroup` e Média por padrão;
   - "Data de entrega (opcional)", com `type="date"`;
   - "Responsáveis (opcional)", com o `AssigneePicker`;
   - o botão "Criar tarefa" (`primary`, `large`, `block`) e o botão "Cancelar".

   O foco no primeiro campo inválido usa a ordem `['title', 'description', 'priority', 'dueDate']`.

8. **Documentação.** `AGENTS.md`, skill `criar-tela`, `docs/arquitetura.md` e, se for o caso, `docs/design.md` (veja "Alterados").
9. **Verificação final.** Rodar `npm test`, `npm run lint` e `npm run format:check`, ler a saída e relatar as falhas pelo nome. Depois, fazer a checagem manual abaixo.

## Verificação manual (navegador, ~375px)

Com `npm run dev` e o DevTools em modo celular (iPhone SE / 375px), usando um grupo com pelo menos 3 membros:

- [ ] `/`: o "+" aparece ao lado do sino; numa conta **sem grupo**, não aparece.
- [ ] Tocar no "+" abre `/tasks/new` com a aba Tarefas ativa e Média marcada.
- [ ] Salvar com título vazio, só com espaços ou com 121 caracteres mostra a mensagem embaixo do campo, põe o foco nele e **não** gera nenhum `POST` na aba Network.
- [ ] Descrição com 1001 caracteres mostra a mensagem no campo e nada é enviado; o contador mostra `1001/1000`.
- [ ] Só com o título: volta para `/` e a tarefa está no topo, "A fazer", com "Prioridade média" e "Sem responsável"; o "voltar" do navegador não reabre o formulário.
- [ ] Com dois responsáveis, prioridade Alta e uma data: o card mostra os dois nomes e "Prioridade alta"; no `GET`, `dueDate` é `AAAA-MM-DDT00:00:00.000Z`.
- [ ] Partindo de `/?status=DONE&mine=1`, depois de salvar a pessoa cai em `/` sem filtros e vê a tarefa.
- [ ] Responsável que saiu do grupo: com o formulário aberto, remover o membro (pelo Studio ou por outra sessão), marcá-lo e salvar mostra no topo o banner "Só é possível atribuir tarefas a membros do grupo." / "Escolha apenas pessoas que participam do grupo.", os campos continuam preenchidos e a lista de membros é atualizada.
- [ ] Sem rede (DevTools offline): aparece o banner de `NetworkError` e o que foi digitado continua nos campos.
- [ ] Falha só no `GET /members` (bloquear a URL no DevTools): a seção Responsáveis mostra o erro com "Tentar de novo" e dá para salvar sem responsáveis.
- [ ] Não há rolagem horizontal, o teclado virtual não esconde o botão, os alvos têm ≥ 44px, os campos têm fonte de 16px (sem zoom no iOS) e o foco aparece ao navegar por teclado.

## Critérios de aceite → como são atendidos

| Critério da issue                                                      | Onde                                                                                   |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| "+" em Tarefas abre o formulário                                       | `TasksHeader` (`canCreate`) → `/tasks/new`                                             |
| Título válido → tarefa criada, volta à lista com ela no topo           | `CreateTaskForm` → `POST` → `router.replace('/')`; a ordem `createdAt desc` vem da API |
| Responsáveis selecionados aparecem na tarefa criada                    | `AssigneePicker` → `assigneeIds`; o `TaskCard` já mostra os responsáveis               |
| Título vazio ou > 120 → mensagem embaixo do campo e nada enviado       | `validateCreateTask` antes do `apiFetch`, com teste unitário                           |
| Erro da API → mensagem e ação no topo, sem perder o que digitou        | `StatusBanner` com `apiError.message`/`action`, com os campos controlados preservados  |
| Validação espelhada em `src/lib/validation/task.js` com teste unitário | Etapa 2                                                                                |

## Fora de escopo

Editar a tarefa depois de criada (#18); mudar o status e ver o detalhe (#17); ordenações extras na lista; mostrar a data de entrega no `TaskCard` (fica para #17, que deve formatar em UTC).

## Riscos e pontos de atenção

- **Regra duplicada:** se `createSchema` mudar em `src/models/task.js`, `src/lib/validation/task.js` tem que mudar junto (comentário no topo do arquivo, como em `validation/group.js`).
- **Data e fuso:** `Date.parse('YYYY-MM-DD')` vira UTC no navegador e no Node, então o espelho e o backend concordam. O risco está só na **exibição** futura. Se um dia quisermos "data sem hora" de verdade, a mudança é `@db.Date` no schema, a ser feita via skill `alterar-banco`, fora desta issue.
- **Contagem de caracteres:** o Zod usa `string.length` (UTF-16), e o espelho deve usar o mesmo para não divergir com emojis.
- **Dependência da #12:** se o PR da #12 mudar na revisão (por exemplo, `TasksHeader` ou `page.jsx`), rebasear antes de abrir o PR desta issue.
- **Membros desatualizados:** a lista é carregada uma vez ao abrir o formulário. O 400 do backend é a garantia final, e o `reload` dos membros depois do erro deixa a correção rápida.
