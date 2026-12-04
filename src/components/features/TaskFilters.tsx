'use client';

import { SegmentedControl, Text, ToggleSwitch } from '@primer/react';
import { useId } from 'react';
import { STATUS_FILTER_OPTIONS } from '@/lib/tasks';
import type { TaskStatus } from '@/types/api';
import styles from './TaskFilters.module.css';

type Props = {
  status: TaskStatus;
  mine: boolean;
  onStatusChange: (nextStatus: TaskStatus) => void;
  onMineChange: (nextMine: boolean) => void;
};

export default function TaskFilters({ status, mine, onStatusChange, onMineChange }: Props) {
  const mineLabelId = useId();

  function handleStatusIndexChange(index: number) {
    const selected = STATUS_FILTER_OPTIONS[index];
    if (selected) onStatusChange(selected.value);
  }

  return (
    <div className={styles.filters}>
      <SegmentedControl
        aria-label="Filtrar tarefas por status"
        fullWidth
        onChange={handleStatusIndexChange}
        className={styles.segmented}
      >
        {STATUS_FILTER_OPTIONS.map((option) => (
          <SegmentedControl.Button key={option.label} selected={status === option.value}>
            {option.label}
          </SegmentedControl.Button>
        ))}
      </SegmentedControl>

      <div className={styles.mineRow}>
        <Text as="span" id={mineLabelId} size="small" className={styles.mineLabel}>
          Minhas tarefas
        </Text>
        <ToggleSwitch
          aria-labelledby={mineLabelId}
          checked={mine}
          onChange={onMineChange}
          buttonLabelOn="Sim"
          buttonLabelOff="Não"
        />
      </div>
    </div>
  );
}
