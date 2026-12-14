'use client';

import { XIcon } from '@primer/octicons-react';
import { Dialog, IconButton } from '@primer/react';
import { useState } from 'react';
import ChangePasswordForm from './ChangePasswordForm';
import styles from './ChangePasswordDialog.module.css';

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

/** Modal de troca de senha, aberto pelo Perfil (mesmo formato do modal de notificações). */
export default function ChangePasswordDialog({ returnFocusRef, onClose, onSessionExpired }) {
  // Enquanto a troca está em andamento, não fecha: o usuário perderia o resultado.
  const [pending, setPending] = useState(false);

  return (
    <Dialog
      title="Trocar senha"
      subtitle="As outras sessões serão encerradas."
      onClose={(gesture) => {
        if (!pending) onClose(gesture);
      }}
      renderHeader={Header}
      returnFocusRef={returnFocusRef}
      position="center"
      width="large"
      renderFooter={() => null}
    >
      <ChangePasswordForm onSessionExpired={onSessionExpired} onPendingChange={setPending} />
    </Dialog>
  );
}
