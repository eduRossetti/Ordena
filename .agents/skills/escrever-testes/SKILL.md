---
name: escrever-testes
description: Padrões de teste Jest do Ordena (integration por método chamando o handler da rota com banco de teste; unit só para lógica pura de model). Use ao criar ou corrigir testes.
---

# Escrever testes

Config: `jest.config.ts` (projetos `unit` e `integration`). Scripts: `npm test` (sobe o banco antes), `test:unit`, `test:integration`, `test:watch` (usam `--experimental-vm-modules`, exigido pelo Prisma no Jest), `test:coverage` (sobe o banco e mede cobertura) e `test:ci` (o mesmo, sem subir o banco; usado no CI).

Cobertura: o `coverageThreshold` do `jest.config.ts` impõe um piso de linhas e branches em `src/models/` e `src/lib/`. Model ou helper novo sem teste derruba o CI. Rode `npm run test:coverage` antes de dizer que está pronto. Ao melhorar a cobertura, suba o piso aos poucos; nunca o abaixe para fazer o CI passar.

## Integration (`tests/integration/api/v1/<rota>/<metodo>.test.ts`)

- Um arquivo por método HTTP, como no clone-tabnews: `status/get.test.ts`, `status/post.test.ts`.
- Chame o handler exportado pelo `route.ts` direto: `GET(new Request('http://localhost/api/v1/...'), { params: Promise.resolve({ groupId }) })` (no Next 16 `params` é Promise). Asserte `response.status` e o corpo com `toEqual` (o recurso direto, ou o erro `{ name, message, action, statusCode }`).
- Banco `ordena_test` (`tests/integration/setup-env.ts`). O `global-setup.ts` aplica as migrations sozinho antes da suíte. `disconnect-prisma.ts` desconecta o Prisma. `npm test` roda com `--runInBand`: arquivos compartilham o mesmo banco, então nunca remova isso sem isolar os dados.
- Dados: helpers compartilhados vão em `tests/orchestrator.ts` (crie quando surgirem: `clearDatabase`, `createUser`, `createGroup`...). Cada arquivo prepara o que precisa no `beforeAll`/`beforeEach`.
- Exemplos: `tests/integration/api/v1/status/`.

## Unit (`tests/unit/**/*.test.ts`)

- Só para lógica pura de model ou helpers de `src/lib/`, sem banco (ex.: regras de permissão por papel). Não mocke o Prisma para testar query: isso é trabalho do teste de integração.
- Ao testar intencionalmente uma entrada de tipo inválido contra uma função tipada, marque a linha com `// @ts-expect-error entrada inválida de propósito: <motivo>`.

## Regras

- Um teste = um comportamento; nomes em pt-BR descrevendo o resultado ("retorna 403 quando não é membro").
- Sem dependência de ordem ou de dados que outro arquivo criou.
- Endpoint novo cobre, quando aplicável: sucesso, validação (400), não autenticado (401), sem permissão (403), não encontrado (404), conflito (409) e método não permitido (405).
