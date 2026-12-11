import { describe, expect, it } from 'vitest';
import { daysUntil, formatDate, formatQuantity } from '@/utils/format';

describe('formatação', () => {
  it('quantidades com unidade no idioma', () => {
    expect(formatQuantity('1234.5000', 'pt-br', 'kg')).toBe('1.234,5 kg');
    expect(formatQuantity('1234.5000', 'en-us')).toBe('1,234.5');
    expect(formatQuantity(null, 'pt-br')).toBe('—');
  });

  it('datas de calendário não mudam de dia por causa do fuso', () => {
    expect(formatDate('2026-01-01', 'pt-br')).toBe('01/01/2026');
    expect(formatDate(null, 'pt-br')).toBe('—');
  });

  it('dias até a validade', () => {
    const today = new Date(2026, 11, 11);

    expect(daysUntil('2026-12-11', today)).toBe(0);
    expect(daysUntil('2026-12-18', today)).toBe(7);
    expect(daysUntil('2026-12-10', today)).toBe(-1);
    expect(daysUntil(null, today)).toBeNull();
  });
});
