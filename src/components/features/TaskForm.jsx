'use client';

import { Button, FormControl, Radio, RadioGroup, Stack, Text, ToggleSwitch } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import AssigneePicker from '@/components/features/AssigneePicker';
import WeekdayPicker from '@/components/features/WeekdayPicker';
import FormField from '@/components/ui/FormField';
import StatusBanner from '@/components/ui/StatusBanner';
import TextareaField from '@/components/ui/TextareaField';
import { useGroupMembers } from '@/hooks/useGroupMembers';
import { useUser } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import { canGoBackInApp, canGoBackTo } from '@/lib/navigation';
import { PRIORITY_LABELS, sameIds, taskToFormValues } from '@/lib/tasks';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  validateTaskForm,
} from '@/lib/validation/task';
import styles from './TaskForm.module.css';

const FIELDS = ['title', 'description', 'priority', 'recurrenceDays', 'dueDate', 'assigneeIds'];
const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH'];
const initialValues = {
  title: '',
  description: '',
  priority: 'MEDIUM',
  dueDate: '',
  repeat: false,
  recurrenceDays: [],
  assigneeIds: [],
};

export default function TaskForm({ groupId, userId, task = null }) {
  const router = useRouter();
  const { reload: reloadUser } = useUser();
  const {
    status: membersStatus,
    members,
    error: membersError,
    reload: reloadMembers,
  } = useGroupMembers(groupId);

  const isEditing = Boolean(task);
  const taskPath = isEditing ? `/tasks/${encodeURIComponent(task.id)}` : null;

  const [initialFormValues] = useState(() => (task ? taskToFormValues(task) : initialValues));
  const [values, setValues] = useState(initialFormValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const formRef = useRef(null);
  const alertRef = useRef(null);
  const weekdaysRef = useRef(null);
  const assigneesRef = useRef(null);
  const repeatLabelId = useId();

  // Com a lista carregada, ignora quem não é mais membro. Sem ela (carregando ou com erro),
  // mantém a seleção intacta: o envio fica bloqueado até a lista voltar (veja handleSubmit).
  const membersReady = membersStatus === 'ready';
  const activeAssigneeIds = membersReady
    ? values.assigneeIds.filter((id) => members.some((member) => member.userId === id))
    : values.assigneeIds;
  const assigneesError = membersReady ? undefined : fieldErrors.assigneeIds;

  function focusField(name) {
    if (name === 'recurrenceDays') {
      weekdaysRef.current?.focus();
      return;
    }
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

  function handleRepeatChange(checked) {
    setValues((current) => ({ ...current, repeat: checked }));
    setFieldErrors((current) =>
      current.recurrenceDays || current.dueDate
        ? { ...current, recurrenceDays: undefined, dueDate: undefined }
        : current,
    );
  }

  function handleRecurrenceDaysChange(nextDays) {
    setValues((current) => ({ ...current, recurrenceDays: nextDays }));
    setFieldErrors((current) =>
      current.recurrenceDays ? { ...current, recurrenceDays: undefined } : current,
    );
  }

  function handleAssigneesChange(nextIds) {
    setValues((current) => ({ ...current, assigneeIds: nextIds }));
  }

  // Na edição, só usa o "voltar" quando a tela anterior é o detalhe desta tarefa; senão abre o
  // detalhe, para a pessoa ver o resultado (e não cair noutra tela do histórico).
  function goToTask() {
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

  function showError(error) {
    pendingRef.current = false;
    setPending(false);
    setApiError(error);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRef.current) return;

    const dueDateInput = values.repeat ? null : formRef.current?.elements.namedItem('dueDate');
    const { data, fieldErrors: errors } = validateTaskForm(
      { ...values, assigneeIds: activeAssigneeIds },
      { dueDateBadInput: Boolean(dueDateInput?.validity?.badInput) },
    );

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
    const endpoint = isEditing
      ? `/groups/${groupId}/tasks/${encodeURIComponent(task.id)}`
      : `/groups/${groupId}/tasks`;
    const result = await apiFetch(endpoint, {
      method: isEditing ? 'PATCH' : 'POST',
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
          <div className={styles.priorityGrid}>
            {PRIORITY_OPTIONS.map((priority) => (
              <FormControl key={priority} className={styles.radioOption}>
                <Radio value={priority} checked={values.priority === priority} />
                <FormControl.Label>{PRIORITY_LABELS[priority]}</FormControl.Label>
              </FormControl>
            ))}
          </div>
          {fieldErrors.priority ? (
            <RadioGroup.Validation variant="error">{fieldErrors.priority}</RadioGroup.Validation>
          ) : null}
        </RadioGroup>

        <div className={styles.repeatRow}>
          <Text as="span" id={repeatLabelId} weight="semibold" size="small">
            Repetir toda semana
          </Text>
          <ToggleSwitch
            aria-labelledby={repeatLabelId}
            checked={values.repeat}
            onChange={handleRepeatChange}
            buttonLabelOn="Sim"
            buttonLabelOff="Não"
          />
        </div>

        {values.repeat ? (
          <WeekdayPicker
            ref={weekdaysRef}
            value={values.recurrenceDays}
            onChange={handleRecurrenceDaysChange}
            error={fieldErrors.recurrenceDays}
          />
        ) : (
          <FormField
            label="Data de entrega (opcional)"
            type="date"
            className={styles.dateField}
            {...fieldProps('dueDate')}
          />
        )}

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

        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            size="large"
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
            onClick={handleCancel}
            className={styles.actionButton}
          >
            Cancelar
          </Button>
        </div>
      </Stack>
    </form>
  );
}
