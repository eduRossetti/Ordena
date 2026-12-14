'use client';

import { SegmentedControl, Text, ToggleSwitch } from '@primer/react';
import { useId } from 'react';
import { STATUS_FILTER_OPTIONS } from '@/lib/tasks';
import styles from './TaskFilters.module.css';

export default function TaskFilters({ status, mine, onStatusChange, onMineChange }) {
  const mineLabelId = useId();

  function handleStatusIndexChange(index) {
    const selected = STATUS_FILTER_OPTIONS[index];
    if (selected) onStatusChange(selected.value);
  }

  return (
    <div className={styles.filters}>
      <SegmentedControl
        aria-label="Filtrar tarefas por status"
        fullWidth={{ narrow: true, regular: false, wide: false }}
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
