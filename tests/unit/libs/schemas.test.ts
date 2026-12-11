// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { dateSchema, idSchema, quantitySchema } from '@/libs/mcp/schemas';
import { findStockTool } from '@/libs/mcp/catalog';

describe('esquemas das ferramentas', () => {
  it('quantidade aceita número ou texto decimal positivo e devolve texto', () => {
    expect(quantitySchema.parse(2.5)).toBe('2.5');
    expect(quantitySchema.parse('10')).toBe('10');
    expect(quantitySchema.safeParse('0').success).toBe(false);
    expect(quantitySchema.safeParse('1.23456').success).toBe(false);
    expect(quantitySchema.safeParse('-1').success).toBe(false);
  });

  it('datas e ids', () => {
    expect(dateSchema.safeParse('2026-12-11').success).toBe(true);
    expect(dateSchema.safeParse('11/12/2026').success).toBe(false);
    expect(idSchema.parse('7')).toBe(7);
    expect(idSchema.safeParse(0).success).toBe(false);
  });

  it('rejeita argumentos desconhecidos (o modelo não consegue injetar campos)', () => {
    const tool = findStockTool('unit_create')!;

    expect(z.object(tool.input).strict().safeParse({ name: 'Litro', abbreviation: 'L', is_admin: true }).success).toBe(false);
  });

  it('ferramentas sensíveis não expõem a senha ao modelo', () => {
    expect(findStockTool('password_change')!.sensitive).toEqual(expect.arrayContaining(['password']));
    expect(findStockTool('user_reset_password')!.sensitive).toEqual(expect.arrayContaining(['password']));
  });
});
