'use client';

import TaskCard from '@/components/features/TaskCard';
import type { Task } from '@/types/api';
import styles from './TaskList.module.css';

type Props = {
  tasks: Task[];
  refreshing?: boolean;
};

export default function TaskList({ tasks, refreshing = false }: Props) {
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
