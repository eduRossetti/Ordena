# Roadmap: aprender backend web

Checklist do que aprender para ser dev backend (web, com banco de dados, de forma segura e organizada).
Não é para seguir à risca: use como mapa e marque conforme for aprendendo e praticando.

Legenda: **Aprender** = estudar o conceito · **Fazer** = praticar de verdade (de preferência num projeto próprio).

---

## Nível 1: Fundamentos

### Linguagem de programação

- [ ] Aprender: escolher uma linguagem (TypeScript/Node, Python, Go, Java, C#...) e ficar nela
- [ ] Aprender: variáveis, tipos, condicionais, laços, funções
- [ ] Aprender: arrays/listas, objetos/mapas, conjuntos
- [ ] Aprender: tratamento de erros (`try/catch`, erros customizados)
- [ ] Aprender: código assíncrono (`async/await`, promises)
- [ ] Aprender: módulos e organização de arquivos
- [ ] Aprender: gerenciador de pacotes (npm, pip, etc.) e dependências
- [ ] Fazer: pequenos programas de linha de comando sem framework

### Git e terminal

- [ ] Aprender: comandos básicos do terminal Linux (navegar, criar, mover, buscar, permissões)
- [ ] Aprender: `commit`, `branch`, `merge`, `rebase`, `stash`
- [ ] Aprender: Pull Request e revisão de código
- [ ] Aprender: resolver conflitos
- [ ] Aprender: `.gitignore` e o que nunca vai para o repositório
- [ ] Fazer: contribuir num projeto usando branches e PRs

### HTTP e web

- [ ] Aprender: modelo cliente-servidor, URL, DNS, portas
- [ ] Aprender: métodos HTTP (GET, POST, PUT, PATCH, DELETE)
- [ ] Aprender: status codes (2xx, 3xx, 4xx, 5xx) e quando usar cada um
- [ ] Aprender: headers, cookies, query string, body
- [ ] Aprender: JSON e `Content-Type`
- [ ] Aprender: HTTPS/TLS (o que protege e o que não)
- [ ] Aprender: CORS
- [ ] Fazer: inspecionar requisições no DevTools e com `curl`

### Base de computação

- [ ] Aprender: estruturas de dados básicas (lista, pilha, fila, mapa, árvore)
- [ ] Aprender: noção de complexidade (Big O)
- [ ] Aprender: como o sistema operacional lida com processos e arquivos
- [ ] Aprender: variáveis de ambiente

---

## Nível 2: Núcleo do backend

### Banco de dados relacional (SQL)

- [ ] Aprender: tabelas, linhas, colunas, chaves primárias e estrangeiras
- [ ] Aprender: `SELECT`, `INSERT`, `UPDATE`, `DELETE`
- [ ] Aprender: filtros, ordenação, paginação (`WHERE`, `ORDER BY`, `LIMIT`)
- [ ] Aprender: `JOIN` (inner, left)
- [ ] Aprender: agregações (`GROUP BY`, `COUNT`, `SUM`, `HAVING`)
- [ ] Aprender: índices e quando criar
- [ ] Aprender: constraints (`UNIQUE`, `NOT NULL`, `CHECK`)
- [ ] Aprender: transações e propriedades ACID
- [ ] Aprender: níveis de isolamento e condições de corrida
- [ ] Fazer: instalar o PostgreSQL e praticar queries direto no banco
- [ ] Fazer: resolver exercícios de SQL (do simples ao com vários joins)

### Modelagem de dados

- [ ] Aprender: entidades e relacionamentos (1:1, 1:N, N:N)
- [ ] Aprender: normalização (e quando desnormalizar)
- [ ] Aprender: tabelas associativas
- [ ] Aprender: exclusão em cascata e exclusão lógica (soft delete)
- [ ] Aprender: tipos de ID (autoincremento, UUID)
- [ ] Aprender: enums e estados
- [ ] Fazer: desenhar o modelo de um sistema antes de codar

### ORM e migrations

- [ ] Aprender: o que é um ORM e quando vale a pena
- [ ] Aprender: migrations (versionar mudanças do banco)
- [ ] Aprender: por que nunca editar uma migration já aplicada
- [ ] Aprender: mudanças que quebram dados (renomear/remover coluna) em etapas
- [ ] Aprender: seeds e dados de teste
- [ ] Fazer: criar, alterar e reverter tabelas via migration

### APIs REST

- [ ] Aprender: recursos, rotas e verbos
- [ ] Aprender: convenções de nomes e versionamento (`/api/v1`)
- [ ] Aprender: formato padrão de erro
- [ ] Aprender: paginação, filtros e ordenação em listagens
- [ ] Aprender: idempotência
- [x] Aprender: documentação da API (OpenAPI/Swagger) — `public/openapi.yaml` + `/api-docs` (plano em `docs/plans/2026-12-11-swagger.md`)
- [ ] Fazer: construir um CRUD completo de um recurso
- [ ] Fazer: consumir sua API com `curl` ou um cliente HTTP

### Validação

- [ ] Aprender: por que nunca confiar na entrada do cliente
- [ ] Aprender: validar formato, tipo, tamanho e intervalo
- [ ] Aprender: bibliotecas de schema (Zod, Joi, Pydantic, etc.)
- [ ] Aprender: mensagens de erro claras para o usuário
- [ ] Fazer: validar todo body, parâmetro e query de uma rota

### Testes

- [ ] Aprender: teste unitário vs. teste de integração
- [ ] Aprender: o que testar e o que não testar
- [ ] Aprender: banco de teste isolado e limpeza entre testes
- [ ] Aprender: TDD (teste primeiro, depois implementação)
- [ ] Aprender: cobertura de testes e seus limites
- [ ] Fazer: testar cada rota com sucesso, erro de validação e sem permissão
- [ ] Fazer: escrever primeiro o teste que reproduz um bug, depois corrigir

---

## Nível 3: Segurança

### Autenticação

- [ ] Aprender: diferença entre autenticação e autorização
- [ ] Aprender: sessão vs. token (JWT)
- [ ] Aprender: access token e refresh token, e rotação
- [ ] Aprender: cookies seguros (`httpOnly`, `Secure`, `SameSite`)
- [ ] Aprender: logout e revogação de sessão
- [ ] Aprender: o que nunca colocar dentro de um token
- [ ] Aprender: OAuth2 / login social (noção)
- [ ] Fazer: implementar cadastro, login, logout e rota protegida

### Senhas

- [ ] Aprender: por que nunca guardar senha em texto puro
- [ ] Aprender: hash com sal (bcrypt, argon2) e por que o hash é lento de propósito
- [ ] Aprender: recuperação de senha segura
- [ ] Aprender: política de senha e limite de tentativas
- [ ] Fazer: guardar e verificar senhas com hash

### Autorização

- [ ] Aprender: papéis e permissões (RBAC)
- [ ] Aprender: checar dono/membro do recurso em toda rota
- [ ] Aprender: IDOR (acessar o recurso de outro mudando o ID)
- [ ] Aprender: princípio do menor privilégio
- [ ] Fazer: testar que o usuário A não acessa o que é do usuário B

### Vulnerabilidades comuns

- [ ] Aprender: OWASP Top 10
- [ ] Aprender: injeção de SQL e como evitar
- [ ] Aprender: XSS
- [ ] Aprender: CSRF
- [ ] Aprender: exposição de dados sensíveis (resposta que vaza campo demais)
- [ ] Aprender: rate limiting e proteção contra força bruta
- [ ] Aprender: dependências vulneráveis (`npm audit` e similares)
- [ ] Fazer: tentar quebrar a própria API (entradas maliciosas, IDs de outros usuários)

### Segredos e configuração

- [ ] Aprender: variáveis de ambiente e arquivo `.env`
- [ ] Aprender: nunca versionar segredos e como detectar vazamento
- [ ] Aprender: segredos por ambiente (dev, preview, produção)
- [ ] Aprender: o que fazer se um segredo vazar (rotacionar)
- [ ] Fazer: configurar `.env.example` sem valores reais

---

## Nível 4: Organização e qualidade

### Arquitetura

- [ ] Aprender: separar camadas (controller, regra de negócio, acesso a dados)
- [ ] Aprender: responsabilidade única
- [ ] Aprender: injeção de dependência (noção)
- [ ] Aprender: o que é domínio e regra de negócio
- [ ] Aprender: padrões de organização de pastas
- [ ] Fazer: refatorar uma rota com tudo misturado para camadas

### Erros e logs

- [ ] Aprender: erros esperados (400, 404) vs. falhas reais (500)
- [ ] Aprender: classes de erro e um tratador central
- [ ] Aprender: não vazar detalhes internos ao cliente
- [ ] Aprender: níveis de log (info, warn, error) e logs estruturados
- [ ] Aprender: o que nunca logar (senha, token, dados pessoais)
- [ ] Fazer: padronizar todas as respostas de erro

### Código limpo

- [ ] Aprender: nomes claros e funções pequenas
- [ ] Aprender: DRY e quando _não_ abstrair
- [ ] Aprender: princípios SOLID (noção)
- [ ] Aprender: revisão de código (dar e receber)
- [ ] Fazer: reler o próprio código depois de uma semana e simplificar

### Tipagem

- [ ] Aprender: o que a tipagem estática evita
- [ ] Aprender: tipos compartilhados entre backend e frontend
- [ ] Aprender: tipos não existem em runtime (por isso a validação continua necessária)
- [ ] Fazer: tipar um projeto e usar o compilador como rede de segurança

### Automação de qualidade

- [ ] Aprender: linter e formatador
- [ ] Aprender: hooks de commit (checar antes de commitar)
- [ ] Aprender: CI (rodar testes e checagens a cada PR)
- [ ] Aprender: proteção de branch e PR obrigatório
- [ ] Fazer: configurar um pipeline de CI simples

---

## Nível 5: Operação e escala

### Docker e ambiente

- [ ] Aprender: imagem, container, volume, rede
- [ ] Aprender: `docker compose`
- [ ] Aprender: ambiente reproduzível para qualquer pessoa do time
- [ ] Fazer: subir app e banco com um comando

### Deploy

- [ ] Aprender: ambientes (dev, preview/staging, produção)
- [ ] Aprender: build e deploy contínuo
- [ ] Aprender: rodar migrations no deploy com segurança
- [ ] Aprender: rollback
- [ ] Aprender: backup e restauração do banco
- [ ] Fazer: publicar um projeto e acompanhar os logs em produção

### Desempenho

- [ ] Aprender: o problema N+1 de queries
- [ ] Aprender: ler o plano de execução (`EXPLAIN`)
- [ ] Aprender: índices certos e seus custos
- [ ] Aprender: connection pool
- [ ] Aprender: cache simples e invalidação
- [ ] Aprender: medir antes de otimizar
- [ ] Fazer: achar e corrigir uma query lenta

### Observabilidade

- [ ] Aprender: logs, métricas e traces
- [ ] Aprender: health check
- [ ] Aprender: alertas
- [ ] Fazer: descobrir a causa de um erro em produção só pelos logs

---

## Nível 6: Depois, quando houver necessidade real

- [ ] Aprender: filas e jobs em background
- [ ] Aprender: cache distribuído (Redis)
- [ ] Aprender: WebSockets e tempo real
- [ ] Aprender: upload e armazenamento de arquivos
- [ ] Aprender: envio de e-mail
- [ ] Aprender: integração com pagamento
- [ ] Aprender: webhooks
- [ ] Aprender: bancos NoSQL e quando usar
- [ ] Aprender: mensageria e arquitetura orientada a eventos
- [ ] Aprender: microserviços (e por que quase sempre não precisa)
- [ ] Aprender: GraphQL e gRPC
- [ ] Aprender: Kubernetes e infraestrutura como código

---

## Projetos para consolidar

Não seguem receita; escolha o que quiser e decida a forma de fazer.

- [ ] Fazer: API de cadastro e login com sessão
- [ ] Fazer: CRUD de um recurso que pertence ao usuário
- [ ] Fazer: recurso compartilhado entre vários usuários, com papéis e permissões
- [ ] Fazer: sistema com convites e estados (pendente, aceito, recusado)
- [ ] Fazer: relacionamento N:N (ex.: tarefa com várias pessoas)
- [ ] Fazer: paginação, busca e filtros numa listagem grande
- [ ] Fazer: suíte de testes que cobre erros e permissões, não só o caminho feliz
- [ ] Fazer: deploy com banco real e migrations automáticas

---

## Hábitos para o caminho todo

- [ ] Entender cada linha antes de aceitar código gerado por IA
- [ ] Quebrar de propósito para ver como falha (entrada inválida, sem permissão, banco fora)
- [ ] Ler a documentação oficial antes de tutoriais
- [ ] Manter um caderno de erros e do que aprendeu com cada um
- [ ] Revisar o próprio código e pedir revisão dos outros
- [ ] Voltar nos conceitos de segurança com frequência, não só uma vez
