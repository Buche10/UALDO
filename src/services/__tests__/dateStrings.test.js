import { describe, it, expect } from 'vitest';
import { todayDateString, daysAgoDateString } from '../dateStrings';
import { getTodayDateString, getMinOvertimeDateString } from '../overtimeClient';

describe('dateStrings (Brief 48p, seccion 4b)', () => {
  const reference = new Date(2026, 10, 24, 15, 30);

  it('devuelve hoy en formato AAAA-MM-DD con la fecha local', () => {
    expect(todayDateString(reference)).toBe('2026-11-24');
    expect(todayDateString()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('devuelve hace n dias cruzando meses', () => {
    expect(daysAgoDateString(0, reference)).toBe('2026-11-24');
    expect(daysAgoDateString(7, reference)).toBe('2026-11-17');
    expect(daysAgoDateString(40, reference)).toBe('2026-10-15');
  });

  it('overtimeClient reexporta las fechas para no romper a quien ya las usa', () => {
    expect(getTodayDateString(reference)).toBe(todayDateString(reference));
    expect(getMinOvertimeDateString(reference)).toBe(daysAgoDateString(7, reference));
  });
});
