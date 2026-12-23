import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDay } from '@/lib/dates';

describe('fechas', () => {
  it('usa la hora de Guatemala aunque en UTC sea otro día', () => {
    expect(formatDate('2026-01-15T03:00:00.000Z')).toMatch(/^14 ene\.? 2026$/);
  });

  it('incluye la hora local', () => {
    expect(formatDateTime('2026-01-15T16:30:00.000Z')).toMatch(/15 ene\.? 2026.*10:30/);
  });

  it('no lanza con una fecha inválida', () => {
    expect(formatDate('nada')).toBe('—');
    expect(formatDateTime('')).toBe('—');
  });

  it('un día sin hora no se corre', () => {
    expect(formatDay('2026-01-15')).toMatch(/^15 ene\.? 2026$/);
    expect(formatDay('2026-02-30')).toBe('—');
    expect(formatDay('nada')).toBe('—');
  });
});
