'use client';

import { useEffect, useRef, useState } from 'react';
import { Text } from '@primer/react';
import 'swagger-ui-dist/swagger-ui.css';
import styles from './SwaggerUi.module.css';

const SPEC_URL = '/openapi.yaml';

/**
 * Documentação interativa da API (Swagger UI) a partir de `public/openapi.yaml`.
 * O bundle é pesado, então só carrega no navegador, quando a tela abre. A tela é da mesma origem
 * da API: logado no app, o "Try it out" já envia os cookies de sessão.
 */
export default function SwaggerUi() {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    let cancelled = false;

    import('swagger-ui-dist/swagger-ui-bundle.js')
      .then((module) => {
        if (cancelled) return;
        const SwaggerUIBundle = module.default ?? module;
        SwaggerUIBundle({
          domNode: container,
          url: SPEC_URL,
          withCredentials: true,
          docExpansion: 'list',
          defaultModelsExpandDepth: -1,
          persistAuthorization: false,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      container.replaceChildren();
    };
  }, []);

  return (
    <>
      {failed && (
        <Text as="p" className={styles.error} role="alert">
          Não foi possível carregar a documentação. Atualize a página para tentar de novo.
        </Text>
      )}
      <div ref={containerRef} className={styles.container} />
    </>
  );
}
