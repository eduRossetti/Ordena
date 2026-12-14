import { NoteIcon } from '@primer/octicons-react';
import styles from './GroupInfo.module.css';

function initial(name) {
  return (Array.from(name.trim())[0] ?? '?').toUpperCase();
}

function Row({ icon: Icon, label, children }) {
  return (
    <div className={styles.row}>
      <dt className={styles.label}>
        <span className={styles.icon} aria-hidden="true">
          <Icon size={16} />
        </span>
        {label}
      </dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}

/** Cartão com os dados do grupo, no mesmo formato do cartão do Perfil. */
export default function GroupInfo({ group, memberCount }) {
  return (
    <section className={styles.card} aria-label="Dados do grupo">
      <div className={styles.top}>
        <span className={styles.avatar} aria-hidden="true">
          {initial(group.name)}
        </span>
        <div className={styles.identity}>
          <h2 className={styles.name}>{group.name}</h2>
          <span className={styles.count}>
            {memberCount === 1 ? '1 membro' : `${memberCount} membros`}
          </span>
        </div>
      </div>

      <dl className={styles.list}>
        <Row icon={NoteIcon} label="Descrição">
          {group.description ? (
            <span className={styles.description}>{group.description}</span>
          ) : (
            <span className={styles.empty}>Este grupo não tem descrição.</span>
          )}
        </Row>
      </dl>
    </section>
  );
}
