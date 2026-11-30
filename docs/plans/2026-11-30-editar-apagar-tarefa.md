# Plano — Editar e apagar tarefa

- **Issue:** [#18 — Editar e apagar tarefa](https://github.com/eduRossetti/Ordena/issues/18) (projeto "Demandas Ordena", status "Não iniciada").
- **Branch:** `feat/editar-apagar-tarefa`, a partir da `origin/main` atualizada.
- **Depende de:** #13 (formulário, PR #28) e #17 (detalhe, PR #29). Ambas já estão na `main`, então não há pilha de branches. A `main` local está atrasada: rodar `git fetch` antes de criar a branch.

## Objetivo

No detalhe da tarefa (`/tasks/[taskId]`), o autor, os administradores e o dono veem **"Editar"** e **"Apagar"**. "Editar" abre o formulário de criação já preenchido (título, descrição, prioridade, data de entrega e responsáveis) e salva com `PATCH`; ao voltar, o detalhe e a lista mostram os dados novos. "Apagar" pede confirmação, envia `DELETE` e volta para a lista. Um membro comum que não é o autor não vê nenhum dos dois botões. Se a API responder 403 (por exemplo, o cargo da pessoa mudou), a tela mostra `message` e `action`.

## O que já existe

| Peça                                    | Situação                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PATCH /groups/:groupId/tasks/:taskId`  | Pronto (`task.update`). Editar qualquer campo além de `status` exige ser autor, `ADMIN` ou `OWNER`; senão, 403 "Você só pode editar as tarefas que criou." / "Peça ao autor ou a um administrador do grupo.". `assigneeIds` substitui a lista inteira e só aceita membros (400). `description: null` e `dueDate: null` limpam o campo. |
| `DELETE /groups/:groupId/tasks/:taskId` | Pronto (`task.remove`, 204). Mesma regra de permissão. 404 com `action` útil para tarefa inexistente ou de outro grupo.                                                                                                                                                                                                                |
| Testes da API                           | `patch.test.js` (403 para MEMBER não autor, autor/ADMIN/OWNER editam tudo, 400 de responsável de fora, 404, 401) e `delete.test.js` (204 para autor/ADMIN/OWNER, 403, 404, 401).                                                                                                                                                       |
| Papel do usuário no front               | `GET /api/v1/user` devolve `membership: { groupId, groupName, role }`; `useUser()` já expõe isso.                                                                                                                                                                                                                                      |
| Formulário                              | `CreateTaskForm` (`src/components/features/CreateTaskForm.jsx`) com validação espelhada em `src/lib/validation/task.js` (`validateCreateTask`), `AssigneePicker` e tratamento de 401/404/400.                                                                                                                                          |
| Detalhe                                 | `TaskDetail` + `useTask` (com `setTask`) + `TaskStatusButton`. O `ErrorState` já aceita `children`.                                                                                                                                                                                                                                    |
| Saída do grupo                          | Ao sair/ser removido, `group.js` apaga os `task_assignees` da pessoa, então uma tarefa nunca tem responsável que não seja membro.                                                                                                                                                                                                      |
| Dialog de confirmação                   | `@primer/react` 38.47 tem `ConfirmationDialog`. Ainda não é usado no app.                                                                                                                                                                                                                                                              |

**Não há endpoint novo nem mudança de schema.** O trabalho é quase todo de tela, mais um ajuste de mensagem no backend.

### Lacuna no backend

O 403 do `DELETE` reaproveita o texto do `PATCH`: "Você só pode **editar** as tarefas que criou.". Na tela de apagar isso confunde. Passa a ser **"Você só pode apagar as tarefas que criou."** (a `action` continua igual). A mudança é feita com TDD: primeiro o `delete.test.js` passa a exigir o texto novo e a `action`, depois o model muda.

## Decisões

| Tema                      | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quem vê os botões         | Helper puro `canManageTask(task, user)` em `src/lib/tasks.js`: `true` se `user.membership.role` é `OWNER` ou `ADMIN`, ou se `task.createdBy?.id === user.id`. Autor com conta excluída (`createdBy === null`) → só ADMIN/OWNER. É só para a interface: quem decide continua sendo a API (o papel no `useUser` pode estar desatualizado, e por isso existe o tratamento do 403).                                                                                                                             |
| Onde ficam os botões      | Novo `TaskManageActions` abaixo do `TaskStatusButton`: uma linha com dois botões grandes (grid de duas colunas, ≥ 44px). **"Editar"**: `LinkButton` (`PencilIcon`) para `/tasks/[taskId]/edit`. **"Apagar"**: `Button variant="danger"` (`TrashIcon`). Sem permissão, o componente não renderiza nada (nem desabilitado), conforme o critério de aceite.                                                                                                                                                    |
| Rota de edição            | Tela própria, `/tasks/[taskId]/edit`, em vez de alternar um modo dentro do detalhe. Assim o "voltar" do Android cancela a edição, como o usuário espera. Já nasce protegida pelo `proxy.js`, e a aba Tarefas continua ativa (`isTabActive` cobre `/tasks/*`).                                                                                                                                                                                                                                               |
| Reaproveitar o formulário | `CreateTaskForm` vira **`TaskForm`** (`git mv` do `.jsx` e do `.module.css`) com a prop opcional `task`. Sem `task`: cria (`POST`, botão "Criar tarefa", `loadingAnnouncement="Criando tarefa"`, sucesso → `router.replace('/')`, como hoje). Com `task`: edita (`PATCH`, botão "Salvar alterações", `loadingAnnouncement="Salvando alterações"`). O resto (campos, validação, `AssigneePicker`, foco no primeiro erro, banner) é o mesmo. `/tasks/new` passa a usar `<TaskForm />`.                        |
| Valores iniciais          | Helper puro `taskToFormValues(task)` em `src/lib/tasks.js`: `title`; `description ?? ''`; `priority`; `dueDate` em `YYYY-MM-DD` lido em **UTC** (`iso.slice(0, 10)` após validar, porque a data é salva como meia-noite UTC; ler no fuso local recuaria um dia no Brasil); `assigneeIds` a partir de `assignees[].userId`.                                                                                                                                                                                  |
| Corpo do `PATCH`          | Envia os cinco campos editáveis (`title`, `description`, `priority`, `dueDate`, `assigneeIds`) normalizados por `validateCreateTask`, **nunca `status`** (quem muda status é o `TaskStatusButton`). Descrição e data vazias vão como `null`, para limpar. Não há detecção de "nada mudou": a API aceita e devolve a tarefa igual.                                                                                                                                                                           |
| Validação no navegador    | Mesmas regras do `createSchema`/`updateSchema` para esses campos, então reaproveita `validateCreateTask`. Renomear para `validateTaskForm` (e o teste em `tests/unit/lib/validation/task.test.js`), atualizando o comentário de topo para citar os dois schemas.                                                                                                                                                                                                                                            |
| Depois de salvar          | `router.back()` quando `canGoBackInApp()` (volta ao detalhe, que refaz o `GET` ao montar, pois o `next.config` não liga `cacheComponents`); senão `router.replace('/tasks/<id>')`. Na lista, `useTasks` também busca ao montar, então o título novo aparece.                                                                                                                                                                                                                                                |
| Cancelar na edição        | Mesmo comportamento de hoje (`router.back()`, ou `/` sem histórico). No modo edição, a alternativa sem histórico é `/tasks/<id>`. Aproveitar para trocar o `window.history.length > 1` por `canGoBackInApp()`, como já faz o detalhe.                                                                                                                                                                                                                                                                       |
| Guardas da tela de edição | Iguais às do detalhe: `useUser()` carregando → `LoadingState`; erro → `ErrorState` com `reload`; sem grupo → `WelcomeState`. Com grupo, `useTask(groupId, taskId)`: carregando → `LoadingState`; 404 → `ErrorState` com "Voltar para a lista"; outros erros → `ErrorState` com "Tentar novamente". Tarefa carregada, mas `canManageTask` falso (URL digitada) → `ErrorState` "Você não pode editar esta tarefa." / "Peça ao autor ou a um administrador do grupo." com `LinkButton` "Voltar para a tarefa". |
| 403 ao salvar             | Banner crítico com `message`/`action` da API, foco nele, **formulário mantido** (não apaga o que foi digitado) e um botão "Voltar para a tarefa" abaixo do banner, no mesmo padrão do 404 de hoje. Também chama `reloadUser()`, para o papel ficar certo quando a pessoa voltar ao detalhe. `TaskForm` só é desmontado se o `membership` sumir, e isso é o comportamento certo.                                                                                                                             |
| 404 ao salvar             | Mantém o tratamento atual ("Voltar para Tarefas" → `reloadUser()` + `/`): a tarefa foi apagada ou a pessoa saiu do grupo.                                                                                                                                                                                                                                                                                                                                                                                   |
| Confirmação ao apagar     | `ConfirmationDialog` do Primer: título "Apagar tarefa?", texto "“<título>” será apagada para todo o grupo. Não dá para desfazer.", `confirmButtonContent="Apagar"`, `confirmButtonType="danger"`, `cancelButtonContent="Cancelar"`. Abrir com estado local; o foco volta para o botão "Apagar" ao fechar (`returnFocusRef`). Conferir na etapa 1 se o foco inicial cai em "Cancelar" (o padrão seguro para ação destrutiva).                                                                                |
| Fluxo do `DELETE`         | Confirmou → fecha o dialog, botão "Apagar" em `loading` (`loadingAnnouncement="Apagando tarefa"`), e um `ref` impede envio duplo. 204 → `canGoBackInApp()` ? `router.back()` : `router.replace('/')`, preservando os filtros da lista. 401 → `/login`. 404 → `onNotFound` (o `TaskDetail` mostra o estado "Tarefa não encontrada" com "Voltar para a lista"). 403 e outros erros → banner crítico com `message`/`action` acima dos botões, com foco, mais `reloadUser()` no 403.                            |
| Banner do 403 no detalhe  | O `reloadUser()` do 403 vai esconder os botões, porque `canManageTask` passa a ser falso. Por isso o erro de ações fica no estado do `TaskDetail` (repassado por `onError` do `TaskManageActions`) e o banner é renderizado pelo `TaskDetail`. Assim ele continua visível depois que os botões somem.                                                                                                                                                                                                       |
| Fora de escopo            | Histórico de alterações; editar status pelo formulário; desfazer exclusão; controle de concorrência (vale a última gravação).                                                                                                                                                                                                                                                                                                                                                                               |

## Arquivos

### Novos

| Arquivo                                                         | Tipo   | Responsabilidade                                                               |
| --------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| `src/app/(app)/tasks/[taskId]/edit/page.jsx`                    | Página | Guardas, `useTask`, checagem de `canManageTask` e `<TaskForm task={task} />`.  |
| `src/components/features/TaskManageActions.jsx` + `.module.css` | Client | Botões "Editar"/"Apagar", `ConfirmationDialog`, `DELETE` e navegação de volta. |

### Alterados

| Arquivo                                                                 | Mudança                                                                                                                                                                          |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/models/task.js`                                                    | Mensagem própria no 403 de `remove` ("apagar").                                                                                                                                  |
| `tests/integration/.../tasks/[taskId]/delete.test.js`                   | 403 confere `message` nova e `action` (escrito antes do model).                                                                                                                  |
| `tests/integration/.../tasks/[taskId]/patch.test.js`                    | Caso do formulário de edição: autor envia os cinco campos com `description: null`, `dueDate: null` e `assigneeIds: []` e recebe tudo limpo, com `status`/`completedAt` intactos. |
| `src/lib/tasks.js` + `tests/unit/lib/tasks.test.js`                     | `canManageTask` e `taskToFormValues` (TDD).                                                                                                                                      |
| `src/lib/validation/task.js` + `tests/unit/lib/validation/task.test.js` | `validateCreateTask` → `validateTaskForm` e comentário de topo.                                                                                                                  |
| `CreateTaskForm.jsx`/`.module.css` → `TaskForm.jsx`/`.module.css`       | Modo edição (`task`), `PATCH`, textos, 403 e navegação pós-salvar.                                                                                                               |
| `src/app/(app)/tasks/new/page.jsx`                                      | Importa `TaskForm`.                                                                                                                                                              |
| `src/components/features/TaskDetail.jsx` (+ `.module.css`)              | Recebe o `user` (ou `role`), renderiza `TaskManageActions` quando `canManageTask` e mostra o banner de erro das ações.                                                           |
| `src/app/(app)/tasks/[taskId]/page.jsx`                                 | Passa o que o `TaskDetail` precisa para a permissão (`user`).                                                                                                                    |
| `AGENTS.md`                                                             | Telas: `/tasks/[taskId]` com editar/apagar, `/tasks/[taskId]/edit` e `TaskForm` no lugar de `CreateTaskForm`.                                                                    |
| `.agents/skills/criar-tela/SKILL.md`                                    | `TaskForm` (criar/editar), `TaskManageActions`, `ConfirmationDialog` para ações destrutivas e `canManageTask`.                                                                   |
| `docs/design.md` (se tratar de padrões de componente)                   | Registrar `ConfirmationDialog` + `Button variant="danger"` como padrão de ação destrutiva.                                                                                       |

## Etapas

Cada etapa termina com `npm run lint` e `npm run format` limpos. TDD é obrigatório no model e na lógica pura. As telas são validadas com lint e navegador.

0. **Preparar.** `git fetch && git switch -c feat/editar-apagar-tarefa origin/main`. Com aprovação do usuário, mover a #18 para "Em andamento" no projeto "Demandas Ordena".
1. **Leitura prévia.** Na doc do Next em `node_modules/next/dist/docs/01-app/`: segmento aninhado `[taskId]/edit` em página client (`useParams`) e o comportamento do `router.back()` sem `cacheComponents`, ou seja, se o detalhe remonta e refaz o `GET`. No Primer 38: `ConfirmationDialog` (props, foco inicial, `returnFocusRef`), `Button variant="danger"`, `LinkButton` com `leadingVisual`.
2. **403 do `DELETE` (TDD).** Ajustar `delete.test.js` para o texto novo e rodar `npm run test:integration`, que deve falhar. Mudar `remove` até passar. Incluir o caso novo do `patch.test.js`: ele deve passar de cara; se falhar, é bug e se corrige com TDD.
3. **Helpers puros (TDD).** Em `tests/unit/lib/tasks.test.js`:
   - `canManageTask`: OWNER e ADMIN sempre `true`; MEMBER autor `true`; MEMBER não autor `false`; `createdBy: null` com MEMBER `false`; `user` sem `membership` ou `task` nulo `false`.
   - `taskToFormValues`: tarefa completa → valores do formulário; `dueDate: '2026-12-05T00:00:00.000Z'` → `'2026-12-05'`, também com `TZ=America/Sao_Paulo`; `description: null`/`dueDate: null` → `''`; sem `assignees` → `[]`.
     Implementar em `src/lib/tasks.js`.
4. **Renomear a validação.** `validateCreateTask` → `validateTaskForm` (código e teste), sem mudar regras.
5. **`TaskForm`.** `git mv` do `CreateTaskForm` e do CSS, modo edição conforme as decisões, e `/tasks/new` atualizado. Conferir no navegador que criar continua igual.
6. **Tela de edição.** `src/app/(app)/tasks/[taskId]/edit/page.jsx` com `PageHeader` "Editar tarefa" e o botão voltar (`ArrowLeftIcon`, 44px), copiando o padrão do detalhe.
7. **`TaskManageActions` e `TaskDetail`.** Botões, dialog, `DELETE`, banner no `TaskDetail` e `reloadUser()` no 403.
8. **Documentação.** `AGENTS.md`, skill `criar-tela` e, se couber, `docs/design.md`.
9. **Verificação final.** `npm run test:coverage`, `npm run lint` e `npm run format:check`, lendo a saída e relatando falhas pelo nome. Depois, a checagem manual abaixo.

## Verificação manual (navegador, ~375px)

Preparar um grupo com OWNER, ADMIN e dois MEMBERs (A, autor de uma tarefa, e B).

- [ ] OWNER, ADMIN e A (na tarefa de A) veem "Editar" e "Apagar"; B não vê nenhum dos dois, nem desabilitado.
- [ ] Tarefa cujo autor excluiu a conta: só OWNER/ADMIN veem os botões.
- [ ] "Editar" abre o formulário preenchido: título, descrição, prioridade, data de entrega certa (05/12 continua 05/12, sem recuar um dia) e responsáveis marcados.
- [ ] Salvar mudanças válidas volta ao detalhe com os dados novos; voltar à lista mostra o título novo e mantém os filtros (`?status=`, `?mine=1`).
- [ ] Apagar a descrição e a data e desmarcar todos os responsáveis: salva, e o detalhe mostra "Sem descrição", "Sem data" e "Sem responsável".
- [ ] No Network, o corpo do `PATCH` tem os cinco campos e **não** tem `status`; tarefa "Feita" continua "Feita" com a mesma data de conclusão.
- [ ] Título vazio ou com mais de 120 caracteres: erro no campo, com foco nele, e nenhuma requisição.
- [ ] Cancelar/voltar na edição não salva nada.
- [ ] `/tasks/<id>/edit` digitado por B: "Você não pode editar esta tarefa." com "Voltar para a tarefa".
- [ ] 403 ao salvar: abrir a edição de uma tarefa do OWNER como ADMIN, rebaixar esse ADMIN a MEMBER noutra sessão e salvar. Aparecem o banner com a mensagem e a ação da API, e o formulário continua preenchido. Voltando ao detalhe, os botões não aparecem mais.
- [ ] "Apagar" abre o dialog; "Cancelar" e Esc fecham sem apagar e o foco volta ao botão.
- [ ] Confirmar apaga, volta à lista (com os filtros de antes) e a tarefa não aparece mais.
- [ ] 403 ao apagar (ADMIN rebaixado noutra sessão): banner com mensagem "Você só pode apagar as tarefas que criou." e a ação; os botões somem e o banner fica.
- [ ] Tarefa apagada noutra sessão e depois "Apagar" ou "Salvar": estado "Tarefa não encontrada" / "Voltar para Tarefas".
- [ ] Clique duplo em "Salvar alterações" ou na confirmação gera um único `PATCH`/`DELETE`.
- [ ] Offline: o banner de `NetworkError` aparece e nada muda na tela.
- [ ] Criar tarefa (`/tasks/new`) continua funcionando igual.
- [ ] Alvos ≥ 44px, foco visível no teclado, dialog legível no tema escuro e sem rolagem horizontal.

## Critérios de aceite → como são atendidos

| Critério da issue                                         | Onde                                                                                                |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Autor, administrador ou dono vê "Editar" e "Apagar"       | `canManageTask` → `TaskManageActions` no `TaskDetail`                                               |
| Membro comum que não é autor não vê as opções             | `canManageTask` falso → componente não renderiza; `/edit` direto mostra o aviso                     |
| Salvar mudanças válidas → aparecem no detalhe e na lista  | `TaskForm` com `task` → `PATCH` → `router.back()`; `useTask` e `useTasks` refazem o `GET` ao montar |
| Confirmar "Apagar" → a tarefa some e volta à lista        | `ConfirmationDialog` → `DELETE` 204 → volta para `/`                                                |
| Resposta 403 ao salvar ou apagar → vê a mensagem e a ação | Banner com `message`/`action` no `TaskForm` e no `TaskDetail`, mais `reloadUser()`                  |

## Riscos e pontos de atenção

- **Papel desatualizado:** `useUser` busca o usuário uma vez. Os botões podem aparecer ou faltar até o próximo `reload`. A API é a fonte da verdade, e o 403 recarrega o usuário.
- **Renomear `CreateTaskForm`:** confirmar com `grep` que não sobrou nenhum import antigo (página, docs, skill).
- **`router.back()` e remontagem:** se a etapa 1 mostrar que o Next preserva o estado ao voltar, refazer o `GET` do `useTask` explicitamente (por exemplo, com `key` vinda de `searchParams` ou um `reload` no foco da página) em vez de confiar na remontagem.
- **Concorrência:** duas pessoas editando ao mesmo tempo → vale a última gravação. Fica fora de escopo.
