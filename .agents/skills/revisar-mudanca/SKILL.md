---
name: revisar-mudanca
description: Revisa o diff do Ordena contra regras que lint e teste não cobrem (permissão, validação espelhada, estados de tela, contrato da API, qualidade do teste). Use depois de implementar e antes de dizer que está pronto, ou quando pedirem revisão.
---

# Revisar mudança

Só revise e relate. **Não corrija nada** sem o usuário pedir.

## Passos

1. Veja o diff: `git status --short` e `git diff HEAD` (leia também os arquivos novos). Em branch com commits: `git diff main...HEAD`.
2. Para cada pergunta que se aplica ao diff, abra o código e responda com evidência (`arquivo:linha`). Não responda de memória.
3. Relate no formato abaixo.

## Perguntas

- **Permissão:** é checada no model, com o `user` recebido, e não só escondida na tela? Bate com o mapa em `docs/arquitetura.md`? Não membro recebe 404?
- **Vazamento:** a resposta expõe `passwordHash`, e-mail de terceiros ou dado de outro grupo?
- **Validação:** regra mudou no model e também em `src/lib/validation/`? Mensagens em pt-BR?
- **Concorrência:** escrita que depende de leitura anterior está em transação ou protegida por índice único?
- **Contrato:** `public/openapi.yaml` descreve o **formato** novo (campos, status), não só a rota?
- **Banco:** migration destrutiva está em duas etapas?
- **Tela:** trata carregando, vazio e erro? Mostra `message` e `action`? Funciona em ~375px? Mudou algo da seção "Quando atualizar" de `docs/telas.md`?
- **Teste:** verifica o comportamento (corpo, efeito no banco, casos 403/404), e não só o status 200?
- **Escopo:** há mudança que o pedido não pediu, ou item de "Pare e pergunte" (`AGENTS.md`) feito sem aprovação?

## Relato

- **Problemas:** por gravidade, com `arquivo:linha` e o que dá errado na prática.
- **Não verificado:** o que se aplicava mas não deu para conferir.
- Sem problema, diga "nada encontrado" e liste o que foi conferido. Não invente achado.

Se um problema se repete e pode virar teste ou regra de lint, sugira: é melhor que depender desta revisão.
