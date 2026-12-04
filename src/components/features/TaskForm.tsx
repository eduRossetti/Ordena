'use client';

import { Button, FormControl, Radio, RadioGroup, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import AssigneePicker from '@/components/features/AssigneePicker';
import FormField from '@/components/ui/FormField';
import StatusBanner from '@/components/ui/StatusBanner';
import TextareaField from '@/components/ui/TextareaField';
import { useGroupMembers } from '@/hooks/useGroupMembers';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canGoBackInApp, canGoBackTo } from '@/lib/navigation';
import { PRIORITY_LABELS, sameIds, taskToFormValues, type TaskFormValues } from '@/lib/tasks';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateTaskForm,
  type FieldErrors,
  type TaskInputField,
} from '@/lib/validation/task';
import type { ApiErrorBody, Task, TaskPriority } from '@/types/api';
import styles from './TaskForm.module.css';

const FIELDS: TaskInputField[] = ['title', 'description', 'priority', 'dueDate', 'assigneeIds'];
const PRIORITY_OPTIONS: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH'];
const initialValues: TaskFormValues = {
  title: '',
  description: '',
  priority: 'MEDIUM',
  dueDate: '',
  assigneeIds: [],
};

type TextFieldName = 'title' | 'description' | 'dueDate';

type Props = {
  groupId: string;
  userId: string;
  task?: Task | null;
};

export default function TaskForm({ groupId, userId, task = null }: Props) {
  const router = useRouter();
  const { reload: reloadUser } = useUser();
  const {
    status: membersStatus,
    members,
    error: membersError,
    reload: reloadMembers,
  } = useGroupMembers(groupId);

  const isEditing = Boolean(task);
  const taskPath = task ? `/tasks/${encodeURIComponent(task.id)}` : null;

  const [initialFormValues] = useState<TaskFormValues>(() =>
    task ? taskToFormValues(task) : initialValues,
  );
  const [values, setValues] = useState<TaskFormValues>(initialFormValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<TaskInputField>>({});
  const [apiError, setApiError] = useState<ApiErrorBody | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const assigneesRef = useRef<HTMLDivElement>(null);

  // Com a lista carregada, ignora quem não é mais membro. Sem ela (carregando ou com erro),
  // mantém a seleção intacta: o envio fica bloqueado até a lista voltar (veja handleSubmit).
  const membersReady = membersStatus === 'ready';
  const activeAssigneeIds = membersReady
    ? values.assigneeIds.filter((id) => members.some((member) => member.userId === id))
    : values.assigneeIds;
  const assigneesError = membersReady ? undefined : fieldErrors.assigneeIds;

  function focusField(name: TaskInputField) {
    if (name === 'assigneeIds') {
      assigneesRef.current?.focus();
      return;
    }
    const element = formRef.current?.elements.namedItem(name);
    if (!element) return;
    if (element instanceof HTMLElement) {
      element.focus();
    } else if (element instanceof RadioNodeList && element[0] instanceof HTMLElement) {
      element[0].focus();
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const name = event.target.name as TextFieldName;
    const { value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  function handlePriorityChange(selected: string | null) {
    if (!selected) return;
    setValues((current) => ({ ...current, priority: selected as TaskPriority }));
    setFieldErrors((current) => (current.priority ? { ...current, priority: undefined } : current));
  }

  function handleAssigneesChange(nextIds: string[]) {
    setValues((current) => ({ ...current, assigneeIds: nextIds }));
  }

  // Na edição, só usa o "voltar" quando a tela anterior é o detalhe desta tarefa; senão abre o
  // detalhe, para a pessoa ver o resultado (e não cair noutra tela do histórico).
  function goToTask() {
    if (!taskPath) return;
    if (canGoBackTo(taskPath)) {
      router.back();
    } else {
      router.replace(taskPath);
    }
  }

  function handleCancel() {
    if (pendingRef.current) return;
    if (isEditing) {
      goToTask();
    } else if (canGoBackInApp()) {
      router.back();
    } else {
      router.push('/');
    }
  }

  function handleReturnToTask() {
    if (pendingRef.current) return;
    goToTask();
  }

  function showError(error: ApiErrorBody) {
    pendingRef.current = false;
    setPending(false);
    setApiError(error);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;

    const dueDateInput = formRef.current?.elements.namedItem('dueDate');
    const dueDateBadInput =
      dueDateInput instanceof HTMLInputElement && dueDateInput.validity.badInput;
    const { data, fieldErrors: validationErrors } = validateTaskForm(
      { ...values, assigneeIds: activeAssigneeIds },
      { dueDateBadInput },
    );
    const errors: FieldErrors<TaskInputField> = { ...validationErrors };

    // Sem a lista de membros não dá para conferir (nem desmarcar) os responsáveis escolhidos;
    // enviar sem eles gravaria a tarefa sem responsáveis sem a pessoa perceber. Na edição, os
    // responsáveis que a tarefa já tinha e não foram mexidos podem ser salvos assim mesmo.
    const assigneesUntouched =
      isEditing && sameIds(data.assigneeIds, initialFormValues.assigneeIds);
    if (!membersReady && data.assigneeIds.length > 0 && !assigneesUntouched) {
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

    pendingRef.current = true;
    setPending(true);
    const endpoint = task
      ? `/groups/${groupId}/tasks/${encodeURIComponent(task.id)}`
      : `/groups/${groupId}/tasks`;
    const result = await apiFetch<Task>(endpoint, {
      method: task ? 'PATCH' : 'POST',
      body: data,
    });

    if (result.ok) {
      if (isEditing) {
        goToTask();
      } else {
        router.replace('/');
      }
      return;
    }

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    // 400 com responsáveis: provável responsável que saiu do grupo; recarrega a lista.
    if (result.status === 400 && data.assigneeIds.length > 0) reloadMembers();

    // 403 na edição: o cargo pode ter mudado noutra sessão. Atualiza o usuário para que o
    // detalhe reflita a permissão real quando a pessoa voltar (o formulário permanece aberto).
    if (result.status === 403) reloadUser();

    showError(result.error);
  }

  // 404: a tarefa foi apagada ou a pessoa saiu do grupo noutra aba. Não recarrega o usuário
  // sozinho, porque isso trocaria o formulário por outra tela e apagaria o que foi digitado;
  // só atualiza quando a pessoa decide sair.
  async function handleLeaveAfterNotFound() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    await reloadUser();
    router.replace('/');
  }

  function fieldProps(name: TextFieldName) {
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

        {isEditing && apiError?.statusCode === 403 ? (
          <Button
            type="button"
            size="large"
            block
            disabled={pending}
            onClick={handleReturnToTask}
            className={styles.actionButton}
          >
            Voltar para a tarefa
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
            loadingAnnouncement={isEditing ? 'Salvando alterações' : 'Criando tarefa'}
            className={styles.actionButton}
          >
            {isEditing ? 'Salvar alterações' : 'Criar tarefa'}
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
