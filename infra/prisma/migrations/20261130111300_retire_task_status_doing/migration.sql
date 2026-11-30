-- Etapa 1 de 2 (skill alterar-banco): o status DOING foi aposentado.
-- A API não aceita mais DOING; aqui só convertemos os dados existentes, sem mexer no enum,
-- para o código antigo continuar funcionando durante o deploy.
-- A etapa 2 (remover DOING do enum "TaskStatus") vai em outro PR, depois desta estar em produção.
UPDATE "tasks" SET "status" = 'TODO' WHERE "status" = 'DOING';
