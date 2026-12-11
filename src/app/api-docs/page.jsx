import Image from 'next/image';
import NextLink from 'next/link';
import { Heading, Text } from '@primer/react';
import SessionStatus from '@/components/features/SessionStatus';
import SwaggerUi from '@/components/features/SwaggerUi';
import styles from './page.module.css';

export const metadata = { title: 'API · Ordena' };

export default function ApiDocsPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <Image src="/icons/icon-192.png" alt="" width={40} height={40} className={styles.icon} />
          <div>
            <Heading as="h1" variant="small">
              Ordena · API
            </Heading>
            <Text as="p" className={styles.subtitle}>
              Documentação interativa (OpenAPI 3.1)
            </Text>
          </div>
        </div>
        <NextLink href="/" className={styles.back}>
          Abrir o app
        </NextLink>
      </header>

      <div className={styles.session}>
        <SessionStatus />
      </div>

      <SwaggerUi />
    </main>
  );
}
