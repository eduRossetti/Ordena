'use client';

import { Heading } from '@primer/react';
import styles from './PageHeader.module.css';

// Cabeçalho das telas da área logada: ação opcional à esquerda, título (h1) e ações à direita.
export default function PageHeader({ title, leadingAction, children }) {
  return (
    <header className={styles.header}>
      <div className={styles.leading}>
        {leadingAction}
        <Heading as="h1" variant="medium" className={styles.title}>
          {title}
        </Heading>
      </div>
      {children}
    </header>
  );
}
