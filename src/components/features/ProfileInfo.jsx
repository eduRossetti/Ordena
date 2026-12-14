import { MailIcon, PeopleIcon } from '@primer/octicons-react';
import { Label } from '@primer/react';
import { ROLE_LABELS, ROLE_VARIANTS } from '@/lib/groups';
import styles from './ProfileInfo.module.css';

function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = (part) => Array.from(part)[0];
  const letters =
    parts.length > 1 ? first(parts[0]) + first(parts[parts.length - 1]) : first(parts[0] ?? '');
  return (letters ?? '?').toUpperCase();
}

function Row({ icon: Icon, label, children }) {
  return (
    <div className={styles.row}>
      <span className={styles.icon} aria-hidden="true">
        <Icon size={16} />
      </span>
      <div className={styles.content}>
        <dt className={styles.label}>{label}</dt>
        <dd className={styles.value}>{children}</dd>
      </div>
    </div>
  );
}

/** Cartão com os dados da conta, organizados em campos rotulados. */
export default function ProfileInfo({ user }) {
  const { membership } = user;
  return (
    <section className={styles.card} aria-label="Dados da conta">
      <div className={styles.top}>
        <span className={styles.avatar} aria-hidden="true">
          {initials(user.name)}
        </span>
        <div className={styles.identity}>
          <h2 className={styles.name}>{user.name}</h2>
          <span className={styles.username}>@{user.username}</span>
        </div>
      </div>

      <dl className={styles.list}>
        <Row icon={MailIcon} label="E-mail">
          {user.email}
        </Row>
        <Row icon={PeopleIcon} label="Grupo">
          {membership ? (
            <span className={styles.group}>
              {membership.groupName}
              <Label variant={ROLE_VARIANTS[membership.role]}>{ROLE_LABELS[membership.role]}</Label>
            </span>
          ) : (
            <span className={styles.empty}>Sem grupo</span>
          )}
        </Row>
      </dl>
    </section>
  );
}
