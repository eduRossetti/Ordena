# Plano — Ver o detalhe da tarefa e mudar o status

- **Issue:** [#17 — Ver o detalhe da tarefa e mudar o status](https://github.com/eduRossetti/Ordena/issues/17)
- **Branch:** `feat/detalhe-tarefa`.
- **Depende de:** #12 (lista, commit `a19a1bc` em `feat/listar-tarefas`, sem PR) e, na prática, de #13 (cadastrar tarefa), que está **só na árvore de trabalho, sem commit**, em cima de `feat/listar-tarefas`. Antes de começar, a #13 precisa ser commitada na branch dela (`feat/cadastrar-tarefa`); a #17 nasce dessa branch, e o PR só é aberto depois do merge da #12 e da #13, com rebase na `main`.

## Objetivo

Quem toca numa tarefa da lista abre `/tasks/[taskId]` e vê título, descrição, status, prioridade, data de entrega, responsáveis, autor, data de criação e data de conclusão. Ali, qualquer membro alterna o status entre "A fazer" e "Feita" com `PATCH` enviando só `status`; ao marcar como feita aparece a data de conclusão, ao reabrir ela some. Tarefa inexistente ou de outro grupo mostra a mensagem e um botão para voltar à lista.

## Divergência com a issue: não existe mais "Fazendo"

A issue foi escrita antes do commit `a19a1bc`, que **aposentou o status `DOING`** (a API devolve 400 para `DOING`, `statusSchema` aceita só `TODO`/`DONE`, e `STATUS_LABELS` só tem "A fazer" e "Feita"). Então:

- as opções de status na tela são só **A fazer** e **Feita**;
- o critério "muda o status para Fazendo → salvo e atualizado na lista" é atendido como "**reabre** uma tarefa feita (Feita → A fazer) → salvo e atualizado na lista";
- sugerido: atualizar o texto da issue #17 (regras e critério de aceite) para refletir isso antes do PR.

## O que já existe (não precisa de endpoint novo)

| Peça                                   | Situação                                                                                                                                                                                                                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /groups/:groupId/tasks/:taskId`   | Pronto (`task.findOneById`). Devolve a tarefa completa: `title`, `description`, `status`, `priority`, `dueDate`, `createdBy` (`{ id, username, name }` ou `null` se a conta foi excluída), `assignees` (`[{ userId, username, name, assignedAt }]`), `completedAt`, `createdAt`, `updatedAt`. |
| `PATCH /groups/:groupId/tasks/:taskId` | Pronto (`task.update`). Qualquer membro muda **só o `status`**; `DONE` preenche `completedAt`, sair de `DONE` limpa. Devolve a tarefa atualizada.                                                                                                                                             |
| Testes                                 | `get.test.js` (200, 404 inexistente/outro grupo, 404 não membro, 401) e `patch.test.js` (MEMBER muda só status de tarefa alheia com `completedAt`, 400 `DOING`, 403, 404, 401).                                                                                                               |
| Link da lista                          | `TaskCard` já é um `NextLink` para `/tasks/${task.id}`; `isTabActive` já marca Tarefas em `/tasks/*`.                                                                                                                                                                                         |
| Lista atualizada ao voltar             | `useTasks` busca ao montar, sem cache: voltar para `/` já mostra o status novo. Os filtros ficam na URL e são preservados pelo `router.back()`.                                                                                                                                               |
| Esqueleto da tela                      | `src/app/(app)/tasks/[taskId]/page.jsx` com `PageHeader` "Tarefa" e botão "Voltar" (`router.back()` com `/` de alternativa) e `page.module.css` com o ajuste de 44px.                                                                                                                         |
| Rótulos                                | `STATUS_LABELS`, `STATUS_VARIANTS`, `PRIORITY_LABELS`, `PRIORITY_VARIANTS` em `src/lib/tasks.js`.                                                                                                                                                                                             |

### Lacuna no backend

O 404 de tarefa usa `NotFoundError({ message: 'Tarefa não encontrada.' })` sem `action`, então cai no padrão genérico "Verifique se os parâmetros enviados na consulta estão certos.", que não serve para a tela. Como a tela mostra `message` + `action` da API (contrato), o model passa a mandar uma `action` útil: **"Ela pode ter sido apagada ou não ser do seu grupo. Volte para a lista de tarefas."** Mudança feita com TDD (o teste de 404 do GET e do PATCH passa a conferir a `action`), num helper único no model para os três lugares que lançam esse erro (`findOneById`, `update`, `remove`).

## Decisões

| Tema                        | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ler o `taskId`              | A página é client: `useParams()` de `next/navigation` (ou `use(params)`). Conferir na doc do Next 16 (etapa 1) qual é o recomendado em página client e manter o mesmo padrão nas próximas telas.                                                                                                                                                                                                                                                                          |
| Guardas da página           | Iguais a `/tasks/new`: `useUser()` em `loading` → `LoadingState`; `error` → `ErrorState` com `reload`; sem `membership` → `WelcomeState`. Com grupo, renderiza `<TaskDetail groupId taskId userId />`.                                                                                                                                                                                                                                                                    |
| Hook                        | `useTask(groupId, taskId)` em `src/hooks/useTask.js`, no padrão do `useGroupMembers` (`AbortController`, `requestKey`, 401 → `/login`). Devolve `{ status: 'loading' \| 'ready' \| 'error', task, error, reload, setTask }`. `setTask` troca a tarefa pela resposta do `PATCH`, sem refazer o `GET`.                                                                                                                                                                      |
| Layout do detalhe           | `PageHeader` "Tarefa". Abaixo, título (`Heading` h2) e os `Label` de status e prioridade (mesmas variantes do `TaskCard`). Depois, a descrição (com `white-space: pre-wrap`; sem descrição, "Sem descrição" em `--fgColor-muted`) e uma lista de definição (`<dl>`) com: Data de entrega, Responsáveis (um por linha: nome e `@username`, "(você)" para a pessoa logada; vazio → "Sem responsável"), Criada por, Criada em e Concluída em (só quando `completedAt`).      |
| Mudar o status              | Um botão só, porque o status é binário: em `TODO`, **"Marcar como feita"** (`primary`, `large`, `block`, `CheckIcon`); em `DONE`, **"Reabrir tarefa"** (`default`, `large`, `block`). O status atual aparece no `Label` acima, então não fica comunicado só pelo botão. Descartado `SegmentedControl` (já usado nos filtros, ficaria parecendo filtro) e `select` (dois toques para uma ação binária).                                                                    |
| Fluxo do `PATCH`            | Sem atualização otimista: botão `loading` (`loadingAnnouncement="Salvando status"`) e `pending` bloqueia clique duplo. Sucesso → `setTask(result.data)` (o `completedAt` vem do servidor) e um aviso `role="status"` discreto ("Tarefa marcada como feita." / "Tarefa reaberta.") para leitor de tela. Erro → `StatusBanner` crítico acima do botão com `message`/`action`, com foco nele. 404 → vira o estado "tarefa não encontrada". 401 → `router.replace('/login')`. |
| Tarefa não encontrada (404) | `ErrorState` com a `message`/`action` da API e, no lugar de "Tentar novamente", um `LinkButton href="/"` "Voltar para a lista". Para isso o `ErrorState` ganha uma `children` opcional (ação customizada) ou a página compõe `StatusBanner` + botão diretamente; preferir `children` no `ErrorState` para reaproveitar. Outros erros do `GET` (rede, 500) → `ErrorState` com "Tentar novamente" (`reload`).                                                               |
| Voltar                      | O botão "Voltar" do esqueleto é removido do corpo; a página ganha no `PageHeader` um `IconButton` "Voltar" (`ArrowLeftIcon`, `aria-label="Voltar"`, 44px) que faz `router.back()` com `/` de alternativa. Mantém os filtros da lista (`?status=`, `?mine=1`).                                                                                                                                                                                                             |
| Formatação de datas         | Helpers puros em `src/lib/tasks.js`, com teste unitário: `formatDueDate(iso)` usa `Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })` (meia-noite UTC = dia escolhido; sem `timeZone` o Brasil veria o dia anterior); `formatDateTime(iso)` usa `dateStyle: 'short', timeStyle: 'short'` no fuso do aparelho (para `createdAt` e `completedAt`). `null`/inválido → `null`, e a tela decide o texto ("Sem data").                                       |
| Autor excluído              | `createdBy === null` → "Conta excluída" (o GET já garante que a tarefa sobrevive).                                                                                                                                                                                                                                                                                                                                                                                        |
| Fora de escopo nesta issue  | Botões de editar e apagar (#18 e afins) não aparecem, nem desabilitados.                                                                                                                                                                                                                                                                                                                                                                                                  |

## Arquivos

### Novos

| Arquivo                                                  | Tipo   | Responsabilidade                                                                                                 |
| -------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------- |
| `src/hooks/useTask.js`                                   | Hook   | `GET /groups/:groupId/tasks/:taskId` → `{ status, task, error, reload, setTask }`.                               |
| `src/components/features/TaskDetail.jsx` + `.module.css` | Client | Estados (carregando, 404, erro), conteúdo da tarefa e o `TaskStatusButton`.                                      |
| `src/components/features/TaskStatusButton.jsx`           | Client | Botão "Marcar como feita"/"Reabrir tarefa", `PATCH { status }`, banner de erro com foco e aviso `role="status"`. |

### Alterados

| Arquivo                                                 | Mudança                                                                                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/models/task.js`                                    | Helper do 404 com `action` útil, usado em `findOneById`, `update` e `remove`.                                                      |
| `tests/integration/.../tasks/[taskId]/get.test.js`      | 404 confere `message` e `action` (escrito antes da mudança no model).                                                              |
| `tests/integration/.../tasks/[taskId]/patch.test.js`    | Idem para o 404; caso explícito de reabrir (`DONE` → `TODO`) devolvendo `completedAt: null` com o restante da tarefa intacto.      |
| `src/lib/tasks.js` + `tests/unit/lib/tasks.test.js`     | `formatDueDate` e `formatDateTime` (TDD).                                                                                          |
| `src/components/ui/ErrorState.jsx`                      | `children` opcional para ação customizada (o `onRetry` continua funcionando como hoje).                                            |
| `src/app/(app)/tasks/[taskId]/page.jsx` + `.module.css` | Guardas de `useUser()`, `useParams`, botão voltar no cabeçalho e `<TaskDetail />`.                                                 |
| `AGENTS.md`                                             | Domínio/Telas: `/tasks/[taskId]` deixa de ser esqueleto (detalhe + mudar status).                                                  |
| `.agents/skills/criar-tela/SKILL.md`                    | Componentes `TaskDetail`/`TaskStatusButton`, hook `useTask` e os helpers de data (`formatDueDate` em UTC, `formatDateTime` local). |

## Etapas

Cada etapa termina com `npm run lint` e `npm run format` limpos. TDD obrigatório no model e na lógica pura; telas validadas com lint e navegador.

0. **Preparar a branch.** Commitar a #13 em `feat/cadastrar-tarefa` (com aprovação do usuário) e criar `feat/detalhe-tarefa` a partir dela.
1. **Leitura prévia.** Em `node_modules/next/dist/docs/01-app/`: `useParams` vs `use(params)` em página client do segmento dinâmico. No Primer: `IconButton`, `LinkButton`, `Label`, `Button` com `loading`/`leadingVisual`.
2. **404 com `action` (TDD).** Ajustar `get.test.js` e `patch.test.js` para exigir a `action` nova e rodar (`npm run test:integration` — falha). Implementar o helper no model até passar. Incluir o caso de reabrir no `patch.test.js` (deve passar de cara; se não, é bug, corrigir com TDD).
3. **Helpers de data (TDD).** Em `tests/unit/lib/tasks.test.js`: `formatDueDate('2026-12-05T00:00:00.000Z')` → "5 de dezembro de 2026" (independe do `TZ` do processo; rodar também com `TZ=America/Sao_Paulo`); `null`/`'abc'` → `null`; `formatDateTime` devolve texto com data e hora e `null` para vazio. Implementar em `src/lib/tasks.js`.
4. **`useTask`.** Hook no padrão de `useGroupMembers`, com `setTask`.
5. **`ErrorState` com `children`.** Ajuste pequeno, sem quebrar os usos atuais.
6. **`TaskStatusButton` e `TaskDetail`.** Conforme as decisões acima, com alvos ≥ 44px e tokens do Primer no CSS Module.
7. **Página.** Reescrever `src/app/(app)/tasks/[taskId]/page.jsx`.
8. **Documentação.** `AGENTS.md` e skill `criar-tela`.
9. **Verificação final.** `npm test`, `npm run lint` e `npm run format:check`, lendo a saída e relatando falhas pelo nome; depois a checagem manual.

## Verificação manual (navegador, ~375px)

- [ ] Na lista, tocar numa tarefa abre o detalhe com a aba Tarefas ativa e todos os campos (com e sem descrição, data, responsáveis).
- [ ] Data de entrega escolhida como 05/12 aparece como "5 de dezembro de 2026" (não dia 4).
- [ ] "Marcar como feita": o `Label` vira "Feita", aparece "Concluída em …" e o botão vira "Reabrir tarefa"; no Network, o corpo do `PATCH` é só `{ "status": "DONE" }`.
- [ ] Voltar: a lista mantém o filtro de antes, a tarefa saiu de "A fazer" e aparece em "Feitas".
- [ ] "Reabrir tarefa": "Concluída em" some, o status volta a "A fazer" e a lista reflete isso.
- [ ] Como MEMBER que **não** é autor, mudar o status funciona (sem 403).
- [ ] URL com id inexistente, id de tarefa de outro grupo e id que não é UUID: mensagem "Tarefa não encontrada." com a ação nova e "Voltar para a lista" leva a `/`.
- [ ] Apagar a tarefa (Studio/outra sessão) com o detalhe aberto e tocar no botão: vira o estado de 404.
- [ ] Offline: o `PATCH` mostra o banner de `NetworkError` e o status não muda na tela.
- [ ] Clique duplo rápido gera um único `PATCH`.
- [ ] Autor com conta excluída mostra "Conta excluída".
- [ ] Sem rolagem horizontal com título/descrição longos (sem espaços), alvos ≥ 44px e foco visível no teclado.

## Critérios de aceite → como são atendidos

| Critério da issue                                 | Onde                                                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Tocar na tarefa → vê todos os detalhes            | `TaskCard` → `/tasks/[taskId]` → `useTask` + `TaskDetail`                                       |
| Mudar status → salvo e atualizado também na lista | `TaskStatusButton` (`PATCH { status }`); a lista refaz o `GET` ao montar (Feita ↔ A fazer)      |
| Marcar como "Feita" → aparece a data de conclusão | `completedAt` devolvido pelo `PATCH` → `setTask` → "Concluída em" com `formatDateTime`          |
| Tarefa que não existe → mensagem e volta à lista  | 404 do `GET`/`PATCH` → `ErrorState` com `message`/`action` e `LinkButton` "Voltar para a lista" |

## Riscos e pontos de atenção

- **Issue desatualizada (`DOING`):** combinar a mudança do texto da issue antes do PR para a revisão não cobrar "Fazendo".
- **Pilha de branches:** #12 e #13 ainda não estão na `main`. Se mudarem na revisão (`ErrorState`, `TaskCard`, `src/lib/tasks.js`), rebasear antes de abrir o PR desta.
- **Fuso:** `dueDate` em UTC e `createdAt`/`completedAt` no fuso local são formatados de jeitos diferentes de propósito; o teste unitário fixa isso.
- **Concorrência:** duas pessoas mudando o status ao mesmo tempo — vale a última, e a tela mostra o que o servidor devolveu. Sem controle de versão nesta issue.
