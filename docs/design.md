# Design do Ordena

Sistema de design: **GitHub Primer (`@primer/react` + `@primer/primitives`), tema escuro fixo (`dark`)**. Fundo neutro, bordas finas em vez de sombras, cor só onde carrega significado (status, prioridade, ação principal). Este arquivo é a fonte da estética do app.

O tema é **sempre escuro**, ignorando o tema do sistema operacional. Não carregamos o tema claro nem exibimos botão de alternância.

## Tokens oficiais (`@primer/primitives`)

Carregados globalmente em `src/app/globals.css` (`functional/themes/dark.css` + `primitives.css`). Use sempre os tokens oficiais do Primer — **nunca** escreva valores hex soltos em componentes ou CSS Modules.

| Token                                               | Uso                                                         |
| --------------------------------------------------- | ----------------------------------------------------------- |
| `--bgColor-default`                                 | Fundo da página (`#0d1117`)                                 |
| `--bgColor-muted`                                   | Superfícies secundárias, cards, barra inferior              |
| `--borderColor-default`                             | Bordas e divisórias (1px)                                   |
| `--fgColor-default`                                 | Texto principal                                             |
| `--fgColor-muted`                                   | Texto secundário, subtítulos, legendas                      |
| `--fgColor-accent`                                  | Links, destaque de navegação                                |
| `--bgColor-accent-emphasis`                         | Fundo de destaque de acento                                 |
| `--bgColor-accent-muted`                            | Fundo de destaque suave (selecionado)                       |
| `--button-primary-bgColor-rest`                     | Ação principal (gerenciada pelo `Button variant="primary"`) |
| `--fgColor-success` / `--bgColor-success-muted`     | Concluído, sucesso                                          |
| `--fgColor-attention` / `--bgColor-attention-muted` | Prioridade baixa, atenção                                   |
| `--fgColor-danger` / `--bgColor-danger-muted`       | Erro, prioridade alta, ações destrutivas                    |
| `--fgColor-severe` / `--bgColor-severe-muted`       | Prioridade média                                            |
| `--fgColor-done` / `--bgColor-done-muted`           | Reservado (ex.: convite aceito)                             |
| `--focus-outlineColor`                              | Anel de foco acessível                                      |
| `--base-size-*`                                     | Espaçamentos (`4`, `8`, `12`, `16`, `24`, `32`…)            |
| `--borderRadius-medium`                             | Raio padrão de campos, botões e ícones                      |

## Cores com significado de domínio

| Domínio             | Valor     | Semântica Primer |
| ------------------- | --------- | ---------------- |
| Tarefa `TODO`       | A fazer   | `muted`          |
| Tarefa `DONE`       | Feita     | `success`        |
| Prioridade `LOW`    | Baixa     | `attention`      |
| Prioridade `MEDIUM` | Média     | `severe`         |
| Prioridade `HIGH`   | Alta      | `danger`         |
| Convite `PENDING`   | Pendente  | `accent`         |
| Convite `ACCEPTED`  | Aceito    | `success`        |
| Convite `DECLINED`  | Recusado  | `danger`         |
| Convite `CANCELED`  | Cancelado | `muted`          |

Prefira componentes prontos do Primer (`Label`, `StateLabel`, `Banner`) para representar estados. Nunca comunique estado só pela cor: acompanhe de texto ou ícone.

## Regras

- **Contraste:** texto normal ≥ 4,5:1 sobre o fundo. `--fgColor-muted` só para texto secundário, nunca para conteúdo essencial.
- **Ação principal:** um único `Button` com `variant="primary"` por tela. Ações secundárias usam a variante padrão (`default`). Ações destrutivas usam `Button variant="danger"` e pedem confirmação via `ConfirmationDialog` do Primer com `confirmButtonType="danger"` (que inicia o foco em "Cancelar").
- **Foco:** mantenha o anel de foco (`--focus-outlineColor`); nunca remova o `outline` sem substituto visível para teclado (`:focus-visible`).
- **Sem sombras pesadas e sem gradientes.** Hierarquia por borda, espaçamento e peso de fonte.
- **Tipografia e escala:** gerenciadas por `BaseStyles`, `Heading` e `Text` do Primer.
- **Campos e toque no celular:** o `TextInput size="large"` do Primer tem fonte de 14px e 40px de altura, o que dá zoom automático no iOS (fonte < 16px) e alvo abaixo de 44px. Por isso o `FormField` (`src/components/ui/FormField.module.css`) força 16px de fonte e 44px de altura (inclusive no botão de ação interno, como o olho da senha, e em inputs `type="date"`), os botões de formulário e de link ajustam `--control-large-size: 2.75rem` no próprio CSS Module, e opções de `CheckboxGroup`/`RadioGroup` (`FormControl`) garantem `min-height: 2.75rem` e rótulo de 16px. Ao criar campo ou botão novo, use esses wrappers/ajustes em vez do tamanho padrão do Primer.
- **PWA:** `theme_color` e `background_color` em `src/app/manifest.js` e `viewport.themeColor` em `src/app/layout.jsx` usam `#0d1117` (cor de `--bgColor-default`) para a barra do sistema não destoar do app.

## Responsividade e breakpoints

O Ordena continua **mobile-first** (celular como base) e se adapta para tablets, notebooks e monitores largos usando breakpoints alinhados aos do `@primer/primitives` (`@media (min-width: ...)`):

| Faixa                    | Media query | Navegação                               | Conteúdo                                                                              |
| ------------------------ | ----------- | --------------------------------------- | ------------------------------------------------------------------------------------- |
| Celular (base)           | `< 34rem`   | `BottomNav` fixa embaixo                | 1 coluna (`100%`, padding `16px`); botões `100%`; cards separados                     |
| Celular largo / paisagem | `>= 34rem`  | `BottomNav` (links limitados a `36rem`) | 1 coluna até `40rem` centralizada (padding `20px`)                                    |
| Tablet retrato           | `>= 48rem`  | `SideNav` fixa à esquerda (`14rem`)     | Container até `68rem`; lista de tarefas estilo GitHub Issues; forms/perfil `44rem`    |
| Tablet paisagem / PC     | `>= 64rem`  | `SideNav` fixa à esquerda (`15.5rem`)   | Detalhe da tarefa e Grupo em 2 colunas (`minmax(0, 1fr)` + painel lateral)            |
| Desktop largo / monitor  | `>= 80rem`  | `SideNav` fixa à esquerda (`16rem`)     | Teto fixo em `68rem` centralizado para manter leitura confortável em telas widescreen |

- **Notificações:** o sino `NotificationBell` fica no `TasksHeader` (à direita do botão `+` no celular e à direita de `Nova tarefa` no computador) e abre o `InvitesDialog`.
- **Largura de formulários e Perfil:** use a classe `.narrow` (`max-width: 44rem`) em `src/app/(app)/layout.module.css` para impedir que campos de texto estiquem além da largura confortável em telas grandes.
- **Telas de autenticação (`(auth)`):** mantêm o layout limpo sem borda no celular e ganham card (`--bgColor-muted` + `--borderColor-default`) centralizado a partir de `48rem`.

## Como aplicar no código

1. **Tema raiz (`src/app/layout.jsx` e `src/app/globals.css`):**
   - `<html>` define `data-color-mode="dark"`, `data-dark-theme="dark"` e `data-light-theme="light"`.
   - `ThemeProvider colorMode="night"` e `BaseStyles` envolvem `{children}`.
   - `globals.css` importa `dark.css` e `primitives.css`, fixa `color-scheme: dark` e pinta `body` com `var(--bgColor-default)` e `var(--fgColor-default)`.
2. **Componentes:** use `@primer/react` (`Stack`, `Heading`, `Text`, `Button`, `LinkButton`, `Link`, `FormControl`, `TextInput`, `Banner`…) e ícones de `@primer/octicons-react`. Wrappers do projeto ficam em `src/components/ui/` (`FormField`, `PasswordField`, `StatusBanner`).
3. **CSS próprio:** apenas em `*.module.css`, usando exclusivamente tokens do Primer (`var(--bgColor-*)`, `var(--fgColor-*)`, `var(--borderColor-*)`, `var(--base-size-*)`, `var(--borderRadius-*)`), nunca hex nem utilitários de Tailwind.
