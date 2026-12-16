import BottomNav from '@/components/features/BottomNav';
import SideNav from '@/components/features/SideNav';
import UserProvider from '@/components/features/UserProvider';
import UserStaleNotice from '@/components/features/UserStaleNotice';
import styles from './layout.module.css';

export default function AppLayout({ children }) {
  return (
    <UserProvider>
      <div className={styles.shell}>
        <SideNav />
        <main className={styles.main}>
          <div className={styles.content}>
            <UserStaleNotice />
            {children}
          </div>
        </main>
        <BottomNav />
      </div>
    </UserProvider>
  );
}
