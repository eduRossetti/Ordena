'use client';

import TaskCard from '@/components/features/TaskCard';
import styles from './TaskList.module.css';

export default function TaskList({ tasks, refreshing = false }) {
  return (
    <ul
      aria-label="Lista de tarefas"
      aria-busy={refreshing || undefined}
      className={refreshing ? `${styles.list} ${styles.refreshing}` : styles.list}
    >
      {tasks.map((task) => (
        <li key={task.id} className={styles.item}>
          <TaskCard task={task} />
        </li>
      ))}
    </ul>
  );
}
