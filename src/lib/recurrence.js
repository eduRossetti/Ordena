/**
 * Lógica pura de recorrência semanal de tarefas (sem Prisma nem React).
 *
 * O fuso `America/Sao_Paulo` é fixo no app inteiro para decidir "hoje" e o dia da semana.
 */

export const APP_TIME_ZONE = 'America/Sao_Paulo';

export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const WEEKDAY_SHORT_LABELS = {
  MON: 'Seg',
  TUE: 'Ter',
  WED: 'Qua',
  THU: 'Qui',
  FRI: 'Sex',
  SAT: 'Sáb',
  SUN: 'Dom',
};

export const WEEKDAY_LABELS = {
  MON: 'segunda',
  TUE: 'terça',
  WED: 'quarta',
  THU: 'quinta',
  FRI: 'sexta',
  SAT: 'sábado',
  SUN: 'domingo',
};

const INTL_WEEKDAY_MAP = {
  Mon: 'MON',
  Tue: 'TUE',
  Wed: 'WED',
  Thu: 'THU',
  Fri: 'FRI',
  Sat: 'SAT',
  Sun: 'SUN',
};

const todayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
});

/**
 * Devolve a data (`YYYY-MM-DD`) e o dia da semana (`MON`..`SUN`) no fuso do app.
 */
export function today(now = new Date()) {
  const parts = todayFormatter.formatToParts(now);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${byType.year}-${byType.month}-${byType.day}`,
    weekday: INTL_WEEKDAY_MAP[byType.weekday],
  };
}

/**
 * Remove duplicados/inválidos e ordena de segunda a domingo (`WEEKDAYS`).
 */
export function sortWeekdays(days) {
  if (!Array.isArray(days) || days.length === 0) return [];
  const selected = new Set(days);
  return WEEKDAYS.filter((day) => selected.has(day));
}

const WORKDAYS_KEY = 'MON,TUE,WED,THU,FRI';
const WEEKEND_KEY = 'SAT,SUN';

/**
 * Formata a lista de dias para exibição em pt-BR.
 * Devolve `null` quando a tarefa não é recorrente.
 */
export function formatRecurrence(days) {
  const sorted = sortWeekdays(days);
  if (sorted.length === 0) return null;
  if (sorted.length === WEEKDAYS.length) return 'Todo dia';

  const key = sorted.join(',');
  if (key === WORKDAYS_KEY) return 'Dias úteis';
  if (key === WEEKEND_KEY) return 'Fins de semana';

  const labels = sorted.map((day) => WEEKDAY_SHORT_LABELS[day]);
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

/**
 * Devolve o nome do próximo dia em que a tarefa ocorre (a partir de amanhã),
 * ou `null` quando não há dias válidos.
 */
export function nextOccurrence(days, now = new Date()) {
  const sorted = sortWeekdays(days);
  if (sorted.length === 0) return null;

  const selected = new Set(sorted);
  const currentIndex = WEEKDAYS.indexOf(today(now).weekday);

  for (let offset = 1; offset <= WEEKDAYS.length; offset += 1) {
    const candidate = WEEKDAYS[(currentIndex + offset) % WEEKDAYS.length];
    if (selected.has(candidate)) {
      return WEEKDAY_LABELS[candidate];
    }
  }

  return null;
}
