import { describe, expect, it } from 'vitest';
import i18n from '@/libs/i18n';
import { buildFormSchema, toFormValues } from '@/app/(protected)/chat/_components/forms/schema';
import { findStockTool } from '@/libs/mcp/catalog';

describe('esquema yup do formulário', () => {
  const fields = findStockTool('items_create')!.form!.fields;

  it('converte valores do modelo para o formato dos inputs', () => {
    expect(toFormValues(fields, { product_id: 3, quantity: 8 })).toEqual(expect.objectContaining({ product_id: '3', quantity: '8' }));
  });

  it('valida decimal positivo e data', async () => {
    const schema = buildFormSchema(fields, toFormValues(fields, {}), i18n.t);

    await expect(schema.validate({ ...toFormValues(fields, {}), product_id: '1', quantity: '-2', produced_at: '2026-01-01' })).rejects.toThrow();
    await expect(schema.validate({ ...toFormValues(fields, {}), product_id: '1', quantity: '2,5', produced_at: '2026-01-01' })).resolves.toBeTruthy();
  });
});
