'use client';

import { ChecklistIcon, PeopleIcon, PersonIcon } from '@primer/octicons-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@/hooks/useUser';
import { TABS, isTabActive } from '@/lib/navigation';
import styles from './SideNav.module.css';

const TAB_ICONS = {
  checklist: ChecklistIcon,
  people: PeopleIcon,
  person: PersonIcon,
};

function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = (part) => Array.from(part)[0];
  const letters =
    parts.length > 1 ? first(parts[0]) + first(parts[parts.length - 1]) : first(parts[0] ?? '');
  return (letters ?? '?').toUpperCase();
}

export default function SideNav() {
  const pathname = usePathname();
  const { user } = useUser();

  return (
    <aside className={styles.aside}>
      <div className={styles.brandRow}>
        <Link href="/" className={styles.brand}>
          <Image src="/icons/icon-192.png" alt="" width={28} height={28} className={styles.icon} />
          <span className={styles.brandName}>Ordena</span>
        </Link>
      </div>

      <nav aria-label="Navegação principal" className={styles.nav}>
        <ul className={styles.list}>
          {TABS.map((tab) => {
            const active = isTabActive(pathname, tab.href);
            const Icon = TAB_ICONS[tab.icon];

            return (
              <li key={tab.href} className={styles.item}>
                <Link
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={active ? `${styles.link} ${styles.active}` : styles.link}
                >
                  <Icon size={18} aria-hidden="true" className={styles.navIcon} />
                  <span className={styles.label}>{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {user ? (
        <div className={styles.footer}>
          <Link href="/profile" className={styles.userLink}>
            <span className={styles.avatar} aria-hidden="true">
              {initials(user.name)}
            </span>
            <span className={styles.userMeta}>
              <span className={styles.userName}>{user.name}</span>
              <span className={styles.userSub}>
                {user.membership ? user.membership.groupName : `@${user.username}`}
              </span>
            </span>
          </Link>
        </div>
      ) : null}
    </aside>
  );
}
