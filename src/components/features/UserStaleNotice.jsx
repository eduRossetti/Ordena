'use client';

import { Button } from '@primer/react';
import StatusBanner from '@/components/ui/StatusBanner';
import { useUser } from '@/hooks/useUser';
import styles from './UserStaleNotice.module.css';

/**
 * Aviso quando o `GET /user` falhou (ex.: sem rede) e a tela segue com o último usuário salvo no
 * cache local: sem ele, dados possivelmente velhos ficariam na tela sem ninguém saber.
 */
export default function UserStaleNotice() {
  const { fromCache, error, refreshing, reload } = useUser();
  if (!fromCache || !error) return null;

  return (
    <div className={styles.notice}>
      <StatusBanner variant="warning" title="Não foi possível atualizar seus dados.">
        Você está vendo as últimas informações salvas neste aparelho.
      </StatusBanner>
      <Button type="button" size="small" disabled={refreshing} onClick={reload}>
        Tentar novamente
      </Button>
    </div>
  );
}
