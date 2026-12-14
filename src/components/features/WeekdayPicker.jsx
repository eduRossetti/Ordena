'use client';

import { AlertFillIcon } from '@primer/octicons-react';
import { Text } from '@primer/react';
import { useId } from 'react';
import { WEEKDAYS, WEEKDAY_SHORT_LABELS, sortWeekdays } from '@/lib/recurrence';
import styles from './WeekdayPicker.module.css';

export default function WeekdayPicker({ ref, value = [], onChange, error }) {
  const labelId = useId();
  const errorId = useId();
  const selected = new Set(value);

  function handleToggle(day) {
    if (!onChange) return;
    if (selected.has(day)) {
      onChange(value.filter((item) => item !== day));
    } else {
      onChange(sortWeekdays([...value, day]));
    }
  }

  return (
    <div className={styles.field}>
      <Text as="span" id={labelId} weight="semibold" size="small" className={styles.label}>
        Dias da semana
      </Text>

      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={error ? errorId : undefined}
        className={styles.grid}
      >
        {WEEKDAYS.map((day, index) => {
          const pressed = selected.has(day);
          return (
            <button
              key={day}
              ref={index === 0 ? ref : undefined}
              type="button"
              aria-pressed={pressed}
              onClick={() => handleToggle(day)}
              className={styles.dayButton}
            >
              {WEEKDAY_SHORT_LABELS[day]}
            </button>
          );
        })}
      </div>

      {error ? (
        <p id={errorId} role="alert" className={styles.error}>
          <AlertFillIcon size={12} aria-hidden="true" className={styles.errorIcon} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
