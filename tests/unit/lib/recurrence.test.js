import {
  APP_TIME_ZONE,
  WEEKDAYS,
  WEEKDAY_LABELS,
  WEEKDAY_SHORT_LABELS,
  formatRecurrence,
  nextOccurrence,
  sortWeekdays,
  today,
} from '@/lib/recurrence';

describe('src/lib/recurrence', () => {
  it('expõe fuso, dias na ordem de exibição e rótulos em pt-BR', () => {
    expect(APP_TIME_ZONE).toBe('America/Sao_Paulo');
    expect(WEEKDAYS).toEqual(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    expect(WEEKDAY_SHORT_LABELS).toEqual({
      MON: 'Seg',
      TUE: 'Ter',
      WED: 'Qua',
      THU: 'Qui',
      FRI: 'Sex',
      SAT: 'Sáb',
      SUN: 'Dom',
    });
    expect(WEEKDAY_LABELS).toEqual({
      MON: 'segunda',
      TUE: 'terça',
      WED: 'quarta',
      THU: 'quinta',
      FRI: 'sexta',
      SAT: 'sábado',
      SUN: 'domingo',
    });
  });

  describe('today', () => {
    it('calcula data e dia da semana em America/Sao_Paulo na virada de dia UTC', () => {
      // 2026-12-15 02:30 UTC = 2026-12-14 23:30 em São Paulo (segunda-feira)
      expect(today(new Date('2026-12-15T02:30:00Z'))).toEqual({
        date: '2026-12-14',
        weekday: 'MON',
      });

      // 2026-12-15 03:00 UTC = 2026-12-15 00:00 em São Paulo (terça-feira)
      expect(today(new Date('2026-12-15T03:00:00Z'))).toEqual({
        date: '2026-12-15',
        weekday: 'TUE',
      });
    });

    it('reconhece todos os sete dias da semana corretamente', () => {
      expect(today(new Date('2026-12-14T15:00:00Z'))).toEqual({
        date: '2026-12-14',
        weekday: 'MON',
      });
      expect(today(new Date('2026-12-15T15:00:00Z'))).toEqual({
        date: '2026-12-15',
        weekday: 'TUE',
      });
      expect(today(new Date('2026-12-16T15:00:00Z'))).toEqual({
        date: '2026-12-16',
        weekday: 'WED',
      });
      expect(today(new Date('2026-12-17T15:00:00Z'))).toEqual({
        date: '2026-12-17',
        weekday: 'THU',
      });
      expect(today(new Date('2026-12-18T15:00:00Z'))).toEqual({
        date: '2026-12-18',
        weekday: 'FRI',
      });
      expect(today(new Date('2026-12-19T15:00:00Z'))).toEqual({
        date: '2026-12-19',
        weekday: 'SAT',
      });
      expect(today(new Date('2026-12-20T15:00:00Z'))).toEqual({
        date: '2026-12-20',
        weekday: 'SUN',
      });
    });

    it('usa a data atual quando chamado sem argumentos', () => {
      const result = today();
      expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(WEEKDAYS).toContain(result.weekday);
    });
  });

  describe('sortWeekdays', () => {
    it('ordena de segunda a domingo removendo repetidos e valores inválidos', () => {
      expect(sortWeekdays(['FRI', 'MON', 'TUE', 'MON', 'INVALID'])).toEqual(['MON', 'TUE', 'FRI']);
    });

    it('devolve lista vazia para entradas vazias ou inválidas', () => {
      expect(sortWeekdays([])).toEqual([]);
      expect(sortWeekdays(null)).toEqual([]);
      expect(sortWeekdays(undefined)).toEqual([]);
    });
  });

  describe('formatRecurrence', () => {
    it('devolve null quando não há dias', () => {
      expect(formatRecurrence([])).toBeNull();
      expect(formatRecurrence(null)).toBeNull();
    });

    it('formata casos especiais: todos os dias, dias úteis e fins de semana', () => {
      expect(formatRecurrence(['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'])).toBe('Todo dia');
      expect(formatRecurrence(['FRI', 'MON', 'WED', 'TUE', 'THU'])).toBe('Dias úteis');
      expect(formatRecurrence(['SUN', 'SAT'])).toBe('Fins de semana');
    });

    it('formata 1, 2 e 3 ou mais dias na ordem da semana', () => {
      expect(formatRecurrence(['WED'])).toBe('Qua');
      expect(formatRecurrence(['FRI', 'MON'])).toBe('Seg e Sex');
      expect(formatRecurrence(['FRI', 'MON', 'TUE'])).toBe('Seg, Ter e Sex');
      expect(formatRecurrence(['SUN', 'MON', 'WED', 'FRI'])).toBe('Seg, Qua, Sex e Dom');
    });
  });

  describe('nextOccurrence', () => {
    it('encontra o próximo dia ainda na mesma semana', () => {
      // Segunda (2026-12-14)
      const monday = new Date('2026-12-14T15:00:00Z');
      expect(nextOccurrence(['MON', 'FRI'], monday)).toBe('sexta');
      expect(nextOccurrence(['WED', 'FRI'], monday)).toBe('quarta');
    });

    it('dá a volta na semana a partir de amanhã', () => {
      // Sábado (2026-12-19)
      const saturday = new Date('2026-12-19T15:00:00Z');
      expect(nextOccurrence(['MON', 'WED'], saturday)).toBe('segunda');

      // Segunda (2026-12-14), tarefa só na segunda -> próxima é segunda que vem
      const monday = new Date('2026-12-14T15:00:00Z');
      expect(nextOccurrence(['MON'], monday)).toBe('segunda');
    });

    it('respeita o fuso de São Paulo na virada de dia UTC', () => {
      // Ainda é segunda em São Paulo (23:30)
      const lateMondaySp = new Date('2026-12-15T02:30:00Z');
      expect(nextOccurrence(['TUE', 'FRI'], lateMondaySp)).toBe('terça');
    });

    it('devolve null quando não há dias válidos', () => {
      expect(nextOccurrence([], new Date('2026-12-14T15:00:00Z'))).toBeNull();
      expect(nextOccurrence(null, new Date('2026-12-14T15:00:00Z'))).toBeNull();
    });
  });
});
