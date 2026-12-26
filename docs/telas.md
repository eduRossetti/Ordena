# Telas do Ordena

Só o que **não dá para perceber lendo a tela** que você vai mexer. Lista de telas e componentes não entra: veja `src/app/` e `src/components/`. Regras gerais de tela e proteção de rotas estão na skill `criar-tela`.

**Quando atualizar:** mudou o cache do usuário, o estado sem grupo ou criou um comportamento que afeta várias telas e não aparece no arquivo delas.

## Sem grupo

Com `membership === null`, as telas de tarefa (`/`, `/tasks/...`) e de grupo (`/group`, `/group/edit`) mostram `WelcomeState` no lugar do conteúdo. Tela nova que dependa de grupo precisa fazer o mesmo.

## Cache do usuário

O `UserProvider` usa o último usuário salvo no `localStorage` (`src/lib/userCache.js`) enquanto o `GET /api/v1/user` não chega, para as telas já buscarem os dados em paralelo.

- **Mudou o formato de `GET /user`:** suba `VERSION` e atualize `pickPublic`, senão o cache antigo chega incompleto às telas.
- **Usuário vindo do cache não está confirmado:** nesse intervalo, 403/404 de grupo viram "carregando" (`useAwaitingUser`), e não erro. Tela nova que busca dados do grupo precisa usar o hook.
- O cache expira em 7 dias e é limpo no logout, no login, no cadastro, em 401 e em todo `reload()`.
