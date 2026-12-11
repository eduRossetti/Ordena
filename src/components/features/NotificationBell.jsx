'use client';

import { BellIcon } from '@primer/octicons-react';
import { CounterLabel, IconButton } from '@primer/react';
import styles from './NotificationBell.module.css';

/** Sino de notificações com contador de convites pendentes (sem contador quando é zero). */
export default function NotificationBell({ onClick, count = 0, ref }) {
  const label =
    count > 0
      ? `Notificações, ${count} ${count === 1 ? 'convite pendente' : 'convites pendentes'}`
      : 'Notificações';

  return (
    <span className={styles.wrapper}>
      <IconButton
        ref={ref}
        type="button"
        icon={BellIcon}
        variant="invisible"
        size="large"
        aria-label={label}
        aria-disabled={onClick ? undefined : true}
        aria-haspopup="dialog"
        tooltipDirection="sw"
        onClick={onClick}
        className={styles.button}
      />
      {count > 0 ? (
        <CounterLabel scheme="primary" className={styles.counter} aria-hidden="true">
          {count > 99 ? '99+' : count}
        </CounterLabel>
      ) : null}
    </span>
  );
}
