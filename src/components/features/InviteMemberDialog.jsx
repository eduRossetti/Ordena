'use client';

import { PersonAddIcon, XIcon } from '@primer/octicons-react';
import { Button, Dialog, IconButton, Stack } from '@primer/react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import FormField from '@/components/ui/FormField';
import StatusBanner from '@/components/ui/StatusBanner';
import { apiFetch } from '@/lib/api';
import { validateInvite } from '@/lib/validation/invite';
import styles from './InviteMemberDialog.module.css';

// O botão de fechar padrão do Primer tem o rótulo em inglês; este usa pt-BR.
function Header({ dialogLabelId, dialogDescriptionId, title, subtitle, onClose }) {
  return (
    <Dialog.Header>
      <div className={styles.header}>
        <Dialog.Title id={dialogLabelId}>{title}</Dialog.Title>
        <IconButton
          type="button"
          icon={XIcon}
          variant="invisible"
          size="large"
          aria-label="Fechar"
          onClick={() => onClose('close-button')}
          className={styles.close}
        />
      </div>
      <Dialog.Subtitle id={dialogDescriptionId} className={styles.subtitle}>
        {subtitle}
      </Dialog.Subtitle>
    </Dialog.Header>
  );
}

function isGroupGone(result) {
  return result.status === 404 && result.error?.message === 'Grupo não encontrado.';
}

/**
 * Modal para convidar alguém do grupo pelo username (só OWNER e ADMIN), aberto pela lista de membros.
 * Continua aberto após o envio, para convidar mais gente. `onInvited` atualiza os convites pendentes
 * e `onForbidden` sincroniza o cargo/grupo quando a API diz que algo mudou.
 */
export default function InviteMemberDialog({
  groupId,
  returnFocusRef,
  onClose,
  onInvited,
  onForbidden,
}) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [fieldError, setFieldError] = useState();
  const [apiError, setApiError] = useState(null);
  const [sent, setSent] = useState(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const inputRef = useRef(null);
  const bannerRef = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pendingRef.current) return;

    const { data, fieldErrors } = validateInvite({ username });
    setFieldError(fieldErrors.username);
    setApiError(null);
    setSent(null);
    if (fieldErrors.username) {
      inputRef.current?.focus();
      return;
    }

    pendingRef.current = true;
    setPending(true);
    const result = await apiFetch(`/groups/${groupId}/invites`, { method: 'POST', body: data });

    if (result.status === 401) {
      router.replace('/login');
      return;
    }

    pendingRef.current = false;
    setPending(false);

    if (result.ok) {
      setUsername('');
      setSent(data.username);
      onInvited();
      inputRef.current?.focus();
      return;
    }

    // 403 ou 404 de grupo indicam que o cargo ou a participação no grupo mudaram.
    if (result.status === 403 || isGroupGone(result)) onForbidden?.();
    setApiError(result.error);
    requestAnimationFrame(() => bannerRef.current?.focus());
  }

  return (
    <Dialog
      title="Convidar pessoas"
      subtitle="A pessoa recebe o convite nas notificações."
      // Enquanto o envio está em andamento, não fecha: o usuário perderia o resultado.
      onClose={(gesture) => {
        if (!pending) onClose(gesture);
      }}
      renderHeader={Header}
      returnFocusRef={returnFocusRef}
      position="center"
      width="large"
      renderFooter={() => null}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="normal">
          {apiError ? (
            <StatusBanner ref={bannerRef} variant="critical" title={apiError.message}>
              {apiError.action}
            </StatusBanner>
          ) : sent ? (
            <StatusBanner variant="success" title={`Convite enviado para @${sent}.`}>
              Ele aparece nos convites pendentes até ser respondido.
            </StatusBanner>
          ) : null}

          <FormField
            ref={inputRef}
            label="Username"
            name="username"
            value={username}
            error={fieldError}
            onChange={(event) => {
              setUsername(event.target.value);
              setFieldError(undefined);
            }}
            leadingVisual="@"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />

          <Button
            type="submit"
            variant="primary"
            size="large"
            leadingVisual={PersonAddIcon}
            loading={pending}
            loadingAnnouncement="Enviando convite"
            className={styles.button}
          >
            Convidar
          </Button>
        </Stack>
      </form>
    </Dialog>
  );
}
