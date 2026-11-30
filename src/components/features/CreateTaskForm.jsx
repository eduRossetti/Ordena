'use client';

import { Button, FormControl, Radio, RadioGroup, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import AssigneePicker from '@/components/features/AssigneePicker';
import FormField from '@/components/ui/FormField';
import StatusBanner from '@/components/ui/StatusBanner';
import TextareaField from '@/components/ui/TextareaField';
import { useGroupMembers } from '@/hooks/useGroupMembers';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { PRIORITY_LABELS } from '@/lib/tasks';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateCreateTask,
} from '@/lib/validation/task';
import styles from './CreateTaskForm.module.css';

const FIELDS = ['title', 'description', 'priority', 'dueDate', 'assigneeIds'];
const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH'];
const initialValues = {
  title: '',
  description: '',
  priority: 'MEDIUM',
  dueDate: '',
  assigneeIds: [],
};

export default function CreateTaskForm({ groupId, userId }) {
  const router = useRouter();
  const { reload: reloadUser } = useUser();
  const {
    status: membersStatus,
    members,
    error: membersError,
    reload: reloadMembers,
  } = useGroupMembers(groupId);

  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [pending, setPending] = useState(false);
  const formRef = useRef(null);
  const alertRef = useRef(null);
  const assigneesRef = useRef(null);

  // Com a lista carregada, ignora quem não é mais membro. Sem ela (carregando ou com erro),
  // mantém a seleção intacta: o envio fica bloqueado até a lista voltar (veja handleSubmit).
  const membersReady = membersStatus === 'ready';
  const activeAssigneeIds = membersReady
    ? values.assigneeIds.filter((id) => members.some((member) => member.userId === id))
    : values.assigneeIds;
  const assigneesError = membersReady ? undefined : fieldErrors.assigneeIds;

  function focusField(name) {
    if (name === 'assigneeIds') {
      assigneesRef.current?.focus();
      return;
    }
    const element = formRef.current?.elements.namedItem(name);
    if (!element) return;
    if (typeof element.focus === 'function') {
      element.focus();
    } else if (element[0] && typeof element[0].focus === 'function') {
      element[0].focus();
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  function handlePriorityChange(selected) {
    if (!selected) return;
    setValues((current) => ({ ...current, priority: selected }));
    setFieldErrors((current) => (current.priority ? { ...current, priority: undefined } : current));
  }

  function handleAssigneesChange(nextIds) {
    setValues((current) => ({ ...current, assigneeIds: nextIds }));
  }

  function handleCancel() {
    if (pending) return;
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  }

  function showError(error) {
    setPending(false);
    setApiError(error);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;

    const dueDateInput = formRef.current?.elements.namedItem('dueDate');
    const { data, fieldErrors: errors } = validateCreateTask(
      { ...values, assigneeIds: activeAssigneeIds },
      { dueDateBadInput: Boolean(dueDateInput?.validity?.badInput) },
    );

    // Sem a lista de membros não dá para conferir (nem desmarcar) os responsáveis escolhidos;
    // enviar sem eles criaria a tarefa sem responsáveis sem a pessoa perceber.
    if (!membersReady && data.assigneeIds.length > 0) {
      errors.assigneeIds =
        membersStatus === 'error'
          ? 'Não foi possível carregar os membros. Tente de novo para salvar com os responsáveis escolhidos.'
          : 'Aguarde a lista de membros carregar para salvar com os responsáveis escolhidos.';
    }

    setFieldErrors(errors);
    setApiError(null);

    const firstInvalid = FIELDS.find((field) => errors[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    setPending(true);
    const result = await apiFetch(`/groups/${groupId}/tasks`, { method: 'POST', body: data });

    if (result.ok) {
      router.replace('/');
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    // 400 com responsáveis: provável responsável que saiu do grupo; recarrega a lista.
    if (result.status === 400 && data.assigneeIds.length > 0) reloadMembers();

    showError(result.error);
  }

  // 404: a pessoa saiu do grupo (ou ele foi apagado) noutra aba. Não recarrega o usuário
  // sozinho, porque isso trocaria o formulário por outra tela e apagaria o que foi digitado;
  // só atualiza quando a pessoa decide sair.
  async function handleLeaveAfterNotFound() {
    setPending(true);
    await reloadUser();
    router.replace('/');
  }

  function fieldProps(name) {
    return {
      name,
      value: values[name],
      onChange: handleChange,
      error: fieldErrors[name],
    };
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <Stack gap="normal">
        {apiError ? (
          <StatusBanner ref={alertRef} variant="critical" title={apiError.message}>
            {apiError.action}
          </StatusBanner>
        ) : null}

        {apiError?.statusCode === 404 ? (
          <Button
            type="button"
            size="large"
            block
            disabled={pending}
            onClick={handleLeaveAfterNotFound}
            className={styles.actionButton}
          >
            Voltar para Tarefas
          </Button>
        ) : null}

        <FormField
          label="Título"
          hint={`Até ${TASK_TITLE_MAX_LENGTH} caracteres.`}
          autoCapitalize="sentences"
          {...fieldProps('title')}
        />

        <TextareaField
          label="Descrição (opcional)"
          rows={4}
          maxLength={TASK_DESCRIPTION_MAX_LENGTH}
          {...fieldProps('description')}
        />

        <RadioGroup name="priority" onChange={handlePriorityChange}>
          <RadioGroup.Label>Prioridade</RadioGroup.Label>
          {PRIORITY_OPTIONS.map((priority) => (
            <FormControl key={priority} className={styles.radioOption}>
              <Radio value={priority} checked={values.priority === priority} />
              <FormControl.Label>{PRIORITY_LABELS[priority]}</FormControl.Label>
            </FormControl>
          ))}
          {fieldErrors.priority ? (
            <RadioGroup.Validation variant="error">{fieldErrors.priority}</RadioGroup.Validation>
          ) : null}
        </RadioGroup>

        <FormField
          label="Data de entrega (opcional)"
          type="date"
          className={styles.dateField}
          {...fieldProps('dueDate')}
        />

        <div ref={assigneesRef} tabIndex={-1} className={styles.assignees}>
          <AssigneePicker
            status={membersStatus}
            members={members}
            value={activeAssigneeIds}
            onChange={handleAssigneesChange}
            currentUserId={userId}
            error={membersError}
            onRetry={reloadMembers}
            validationError={assigneesError}
          />
        </div>

        <Stack gap="condensed" className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            size="large"
            block
            loading={pending}
            loadingAnnouncement="Criando tarefa"
            className={styles.actionButton}
          >
            Criar tarefa
          </Button>
          <Button
            type="button"
            variant="invisible"
            size="large"
            block
            onClick={handleCancel}
            className={styles.actionButton}
          >
            Cancelar
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}
