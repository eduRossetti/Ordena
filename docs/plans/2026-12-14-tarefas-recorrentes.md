# Plano — Tarefas recorrentes (dias da semana)

- **Issue:** a criar (skill `criar-demanda`), "Tarefas recorrentes por dia da semana".
- **Branch:** `feat/tarefas-recorrentes`, a partir da `origin/main` atualizada.
- **Escopo:** feature completa, do banco à tela, em um PR.

## Objetivo

Poder cadastrar uma tarefa que se repete em dias da semana escolhidos (ex.: segunda, terça e sexta). Nos dias marcados ela aparece em "A fazer"; concluir vale só para o dia, e no próximo dia marcado ela volta a "A fazer".

## Decisões (combinadas com o usuário)

| Tema                 | Decisão                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modelo               | **Uma tarefa só**, concluída por dia. Cada conclusão vira uma linha em `task_completions` (histórico). Sem cron, sem cópias.                             |
| Listagem             | Em "A fazer"/"Feitas" a recorrente **só aparece nos dias marcados**. Novo filtro **"Recorrentes"** lista todas (para ver, editar e apagar).              |
| Dia não concluído    | **Some, sem acumular.** O dia seguinte marcado começa de novo em "A fazer".                                                                              |
| Fuso                 | **Fixo `America/Sao_Paulo`** para decidir "hoje" e o dia da semana, no servidor. Igual para todo o grupo.                                                |
| Data de entrega      | Recorrente **não tem `dueDate`** (a API recusa as duas juntas; o formulário esconde o campo).                                                            |
| Fim da recorrência   | Não há. Repete até editar (tirar os dias) ou apagar.                                                                                                     |
| Permissões           | Iguais às de hoje: qualquer membro conclui/reabre a ocorrência do dia; mudar os dias (`recurrenceDays`) é edição, então exige autor, `ADMIN` ou `OWNER`. |
| Concluir fora do dia | Recusado com 409 (a tarefa não acontece hoje).                                                                                                           |

## Banco (skill `alterar-banco`)

Mudança só aditiva, então a migration é de uma etapa: `npm run db:migrate -- --name task_recurrence`.

```prisma
enum Weekday {
  MON
  TUE
  WED
  THU
  FRI
  SAT
  SUN
}

model Task {
  // ...campos atuais
  /// Vazio = tarefa comum. Com dias = recorrente; `status`/`completedAt` da tarefa ficam TODO/null
  /// e o estado do dia vem de `task_completions`.
  recurrenceDays Weekday[] @default([]) @map("recurrence_days")

  completions TaskCompletion[]
}

model TaskCompletion {
  taskId        String   @db.Uuid @map("task_id")
  date          DateTime @db.Date            // dia (America/Sao_Paulo) da ocorrência
  completedById String?  @db.Uuid @map("completed_by_id")
  completedAt   DateTime @default(now()) @map("completed_at")

  task        Task  @relation(fields: [taskId], references: [id], onDelete: Cascade)
  completedBy User? @relation("TaskCompletions", fields: [completedById], references: [id], onDelete: SetNull)

  @@id([taskId, date])
  @@map("task_completions")
}
```

- `User` ganha `taskCompletions TaskCompletion[] @relation("TaskCompletions")`.
- PK `(task_id, date)` garante uma conclusão por dia (concluir duas vezes é idempotente via `upsert`).
- `completedById` fica guardado para histórico futuro; não é exposto na API nesta versão.

## Lógica pura compartilhada: `src/lib/recurrence.js`

Sem Prisma nem React, usada pelo model e pelas telas (entra no piso de cobertura de `src/lib`):

- `APP_TIME_ZONE = 'America/Sao_Paulo'`.
- `WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']` (ordem de exibição, segunda primeiro).
- `WEEKDAY_SHORT_LABELS` (`Seg`…`Dom`) e `WEEKDAY_LABELS` (`segunda`…`domingo`).
- `today(now = new Date())` → `{ date: 'YYYY-MM-DD', weekday: 'MON' }` no fuso do app, via `Intl.DateTimeFormat` com `timeZone`.
- `sortWeekdays(days)` → sem repetidos e na ordem de `WEEKDAYS`.
- `formatRecurrence(days)` → `'Todo dia'` (7), `'Dias úteis'` (seg–sex), `'Fins de semana'` (sáb+dom), senão `'Seg, Ter e Sex'`; `[]` → `null`.
- `nextOccurrence(days, now)` → próximo dia (a partir de amanhã) com o nome: `'sexta'`, para o aviso "Não acontece hoje. Próxima: sexta."

Teste unitário em `tests/unit/lib/recurrence.test.js`, com `now` fixo cobrindo a virada de dia: `2026-12-15T02:30:00Z` ainda é segunda (14/12) em São Paulo.

## API

### Recurso `Task` (resposta)

Dois campos novos, sempre presentes:

| Campo            | Tipo              | Significado                                                               |
| ---------------- | ----------------- | ------------------------------------------------------------------------- |
| `recurrenceDays` | `Weekday[]`       | `[]` em tarefa comum; senão os dias, em ordem (`MON`…`SUN`).              |
| `occursToday`    | `boolean \| null` | `null` em tarefa comum; na recorrente, se hoje (São Paulo) é um dos dias. |

Na recorrente, `status` e `completedAt` passam a ser **os da ocorrência de hoje**: `DONE` + `completedAt` da linha de `task_completions` de hoje, se existir; senão `TODO` + `null`. Fora dos dias marcados, sempre `TODO`.

### `POST /groups/:groupId/tasks`

- Aceita `recurrenceDays` (opcional, array de `Weekday`, sem repetidos depois de normalizar). Mensagens Zod em pt-BR:
  - valor inválido → `'Informe dias da semana válidos (MON, TUE, WED, THU, FRI, SAT ou SUN).'`
- `recurrenceDays` não vazio com `dueDate` → 400 `'Tarefa recorrente não tem data de entrega.'` / action `'Remova a data ou desmarque a repetição.'`
- `recurrenceDays` não vazio com `status` → 400 (`'Crie a tarefa recorrente e marque como feita depois.'`). O formulário nunca manda `status` na criação.

### `PATCH /groups/:groupId/tasks/:taskId`

- Aceita `recurrenceDays` (conta como edição: exige autor/`ADMIN`/`OWNER`, como os outros campos).
- Valida o **estado final**: se depois do PATCH a tarefa tiver dias **e** `dueDate`, 400 com a mesma mensagem do POST.
- `status` em tarefa recorrente:
  - `occursToday === false` → 409 `ConflictError`: `'Esta tarefa não acontece hoje.'` / `'Ela pode ser concluída nos dias em que se repete.'`
  - `DONE` → `upsert` em `task_completions` (`taskId`, `date` de hoje, `completedById: user.id`).
  - `TODO` → `deleteMany` da conclusão de hoje.
  - Não toca `tasks.status`/`completed_at`.
- Transições:
  - comum → recorrente: `status = TODO`, `completedAt = null` na tarefa (o estado passa a vir das conclusões).
  - recorrente → comum (`recurrenceDays: []`): vira tarefa comum `TODO`; o histórico de conclusões fica no banco.
- Se o mesmo PATCH trouxer `recurrenceDays` e `status`, aplica os dias primeiro e decide o `status` pelo estado novo.

### `GET /groups/:groupId/tasks`

- `?status=TODO|DONE` (como hoje): tarefas comuns filtradas pela coluna **+** recorrentes com `occursToday`, filtradas pelo status do dia.
- Sem `status`: comuns + recorrentes de hoje.
- **Novo** `?recurring=true`: todas as recorrentes do grupo, qualquer dia, cada uma com o status de hoje. Combinado com `status`, filtra pelo status do dia. Valor diferente de `true` → 400.
- Consulta única: `where: { groupId, OR: [{ recurrenceDays: { isEmpty: true }, status }, { recurrenceDays: { has: weekday } }] }`, com `completions: { where: { date: hoje }, select: { completedAt: true } }`, e o filtro de status das recorrentes feito em JS. Ordem segue `createdAt desc, id desc`.

### `GET /groups/:groupId/tasks/:taskId`

Sem mudança de contrato além dos campos novos (`formatTask` calcula `status`/`occursToday`).

### Organização no model `src/models/task.js`

- `weekdaySchema`, `recurrenceDaysSchema` (array → `sortWeekdays`).
- `taskSelect` ganha `recurrenceDays` e `completions` (filtradas pela data de hoje; o `select` vira função `taskSelect(today)`).
- `formatTask(task, today)` deriva `status`, `completedAt` e `occursToday` e não expõe `completions`.
- Helper interno `setTodayCompletion(tx, taskId, user, today, status)`.

## Telas

### `src/lib/validation/task.js`

- `validateTaskForm` normaliza `recurrenceDays` (filtra inválidos, `sortWeekdays`) e recebe `repeat` (toggle):
  - `repeat` ligado e nenhum dia → `fieldErrors.recurrenceDays = 'Escolha ao menos um dia da semana.'` (só no front: na API, `[]` = tarefa comum).
  - `repeat` ligado → envia `dueDate: null`; desligado → envia `recurrenceDays: []`.
- `src/lib/tasks.js`: `taskToFormValues` devolve `repeat` e `recurrenceDays`.

### `TaskForm` (criar e editar)

- Abaixo da prioridade: `ToggleSwitch` **"Repetir toda semana"**.
- Ligado: mostra o novo `WeekdayPicker` e esconde "Data de entrega".
- `WeekdayPicker` (`src/components/features/WeekdayPicker.jsx` + `.module.css`): 7 botões-alternância (`Seg`…`Dom`), `aria-pressed`, `role="group"` com `aria-labelledby`, alvo ≥ 44px; em 375px cabem em uma linha (7 × 44px + gaps). Mensagem de erro no padrão dos outros campos e `focus` no primeiro botão quando inválido.
- `FIELDS` ganha `recurrenceDays` (ordem de foco no erro).

### Lista (`/`)

- `STATUS_FILTER_OPTIONS` ganha `{ value: 'RECURRING', label: 'Recorrentes' }`; `parseStatusFilter` aceita `RECURRING`. URL: `/?status=RECURRING`.
- `useTasks`: `RECURRING` vira `?recurring=true` na chamada; `TODO`/`DONE` seguem como hoje.
- `TaskCard`: linha com `SyncIcon` + `formatRecurrence` quando há dias. Na aba "Recorrentes", o rótulo de status de quem não acontece hoje vira `Hoje não` (variante `secondary`) em vez de "A fazer". O `aria-label` inclui "Repete: Seg, Ter e Sex".
- `GroupTasks`: estado vazio da aba: "Nenhuma tarefa recorrente" / "Crie uma tarefa e ligue "Repetir toda semana"."
- "Minhas tarefas" continua no cliente e vale para as três abas.

### Detalhe (`/tasks/[taskId]`)

- `TaskDetail`: linha "Repete" com `formatRecurrence`; status mostrado como "Feita hoje" / "A fazer hoje".
- `TaskStatusButton` em recorrente:
  - acontece hoje: "Marcar como feita hoje" / "Desfazer conclusão de hoje"; mensagens `role="status"` correspondentes.
  - não acontece hoje: botão desabilitado com o texto "Não acontece hoje. Próxima: sexta." (via `nextOccurrence`). Um 409 vindo da API (virou o dia com a tela aberta) mostra o banner e recarrega a tarefa.

## Documentação

| Arquivo                              | O quê                                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `public/openapi.yaml`                | Enum `Weekday`; `Task` com `recurrenceDays`/`occursToday`; corpo de POST/PATCH; `?recurring`; 409 no PATCH. |
| `docs/arquitetura.md`                | Tabela `task_completions`, coluna `recurrence_days`, regra de recorrência e fuso fixo.                      |
| `AGENTS.md`                          | Domínio: `Task` com `recurrenceDays` e `TaskCompletion`; telas: filtro "Recorrentes" e `WeekdayPicker`.     |
| `.agents/skills/criar-tela/SKILL.md` | Só se o `WeekdayPicker` virar padrão de alternância reutilizável.                                           |

## Etapas

Cada etapa termina com `npm run lint` e `npm run format` limpos. TDD no model, nas rotas e em `src/lib`.

0. **Preparar.** Criar a issue (skill `criar-demanda`, com aprovação), `git fetch && git switch -c feat/tarefas-recorrentes origin/main`.
1. **Leitura prévia.** Prisma 7: listas de enum no Postgres (`Weekday[]`, filtros `has`/`isEmpty`) e `@db.Date`. Primer: `ToggleSwitch` em formulário e botão de alternância (`aria-pressed`) para o `WeekdayPicker`.
2. **`src/lib/recurrence.js` (TDD).** Teste unitário primeiro (`today` na virada de dia, `formatRecurrence` com os casos especiais, `nextOccurrence` incluindo semana que dá a volta), depois a implementação.
3. **Schema + migration.** Enum, coluna, tabela e relação; `npm run db:migrate -- --name task_recurrence`; conferir o SQL gerado (só `CREATE`/`ALTER ... ADD`).
4. **POST (TDD).** Em `tests/integration/api/v1/groups/[groupId]/tasks/post.test.js`: cria com dias (resposta ordenada, `occursToday` certo), dia inválido 400, dias + `dueDate` 400, dias + `status` 400, repetidos viram um. Depois o model.
5. **PATCH (TDD).** Em `.../[taskId]/patch.test.js`: concluir/reabrir a ocorrência de hoje (outra chamada não cria segunda linha), 409 fora do dia, MEMBER não autor não muda os dias (403) mas conclui (200), comum ↔ recorrente, estado final com dias + `dueDate` 400.
6. **GET lista e detalhe (TDD).** `get.test.js`: recorrente de hoje aparece em `TODO` e, concluída, em `DONE`; a de outro dia não aparece em nenhuma; `?recurring=true` traz todas; `?recurring=x` 400; tarefas comuns inalteradas. Nos testes, os dias saem de `today().weekday` (hoje e "todos menos hoje"), para não depender da data em que rodam.
7. **OpenAPI.** Atualizar a spec; `tests/unit/openapi.test.js` deve seguir verde.
8. **Validação e helpers do front (TDD).** `tests/unit/lib/validation/…` e `tests/unit/lib/tasks.test.js` (`taskToFormValues`, `parseStatusFilter` com `RECURRING`).
9. **`WeekdayPicker` + `TaskForm`.** Criar e editar com repetição; conferir no navegador.
10. **Lista e detalhe.** Filtro "Recorrentes", `TaskCard`, `TaskDetail`, `TaskStatusButton`.
11. **Documentação.** Tabela acima.
12. **Verificação final.** `npm run test:coverage`, `npm run lint`, `npm run format:check`, lendo a saída e relatando falhas pelo nome; depois a checagem manual.

## Verificação manual (navegador, ~375px)

- [ ] Criar tarefa com "Repetir toda semana" em seg/ter/sex: "Data de entrega" some; o card mostra "Seg, Ter e Sex".
- [ ] Ligar a repetição sem dias e salvar: erro no campo, foco no primeiro dia, nenhuma requisição.
- [ ] Num dia marcado: aparece em "A fazer"; "Marcar como feita hoje" leva para "Feitas"; "Desfazer conclusão de hoje" traz de volta.
- [ ] Num dia não marcado (criar com outro dia): não aparece em "A fazer" nem em "Feitas"; aparece em "Recorrentes" com "Hoje não"; no detalhe o botão está desabilitado com "Próxima: …".
- [ ] Dia seguinte (ou mudando os dias para incluir hoje): a tarefa concluída ontem volta como "A fazer".
- [ ] Editar: trocar os dias, desligar a repetição (vira tarefa comum, aceita data) e ligar numa tarefa comum que tinha data (a data some).
- [ ] MEMBER não autor: conclui a ocorrência, não vê "Editar".
- [ ] "Minhas tarefas" funciona nas três abas; `?status=RECURRING` sobrevive ao recarregar.
- [ ] Alvos ≥ 44px nos dias, foco visível, leitor de tela anuncia "Seg, pressionado".

## Riscos e pontos de atenção

- **Virada do dia com a tela aberta:** a lista e o detalhe não se atualizam sozinhos à meia-noite; uma ação fora do dia recebe 409 e a tela recarrega. Aceitável.
- **Relógio do teste:** os testes de integração derivam os dias de `today()`; rodar exatamente na meia-noite de São Paulo pode falhar uma vez. Os unitários usam `now` fixo.
- **Fuso fixo:** membros fora do Brasil veem o dia de Brasília. Decisão consciente; mudar depois significa guardar o fuso no grupo.
- **Performance:** o filtro `has` em array não usa o índice `(group_id, status)`, mas a consulta já é restrita por `group_id`; grupos pequenos não justificam índice GIN agora.
- **`status` com significado duplo:** na recorrente, `tasks.status` fica sempre `TODO` e o valor real vem de `task_completions`. Comentário no schema e em `formatTask` para ninguém ler a coluna direto.
