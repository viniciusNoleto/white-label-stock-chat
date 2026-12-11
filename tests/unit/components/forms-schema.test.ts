import { describe, expect, it } from 'vitest';
import i18n from '@/libs/i18n';
import { buildFormSchema, toFormValues } from '@/app/(protected)/chat/_components/forms/schema';
import { FORM_VARIANTS } from '@/app/(protected)/chat/_components/forms/variants';
import { todayISO } from '@/app/(protected)/chat/_components/forms/types';
import { findStockTool } from '@/libs/mcp/catalog';

const atomicProduct = { 'products:1': { id: 1, is_atomic: true }, 'products:2': { id: 2, is_atomic: false } };

const env = { records: atomicProduct, context: {} };

function schemaFor(toolName: string, values: Record<string, any> = {}, context: Record<string, any> = {}) {
  const form = findStockTool(toolName)!.form!;
  const initial = toFormValues(form.fields, values);
  const base = buildFormSchema(form.fields, initial, i18n.t, { ...env, context });
  const variant = form.variant ? FORM_VARIANTS[form.variant] : undefined;

  return { initial, schema: variant?.extendSchema ? variant.extendSchema(base, { ...env, context, t: i18n.t }) : base };
}

describe('esquema yup do formulário', () => {
  it('converte valores do modelo para o formato dos inputs, com os padrões do web', () => {
    const { initial } = schemaFor('items_create', { product_id: 3 });

    expect(initial).toEqual(expect.objectContaining({ product_id: '3', quantity: 1, produced_at: todayISO() }));
    expect(toFormValues(findStockTool('items_create')!.form!.fields, { quantity: '2,5' }).quantity).toBe(2.5);
  });

  it('registrar produção: positivo, inteiro e no máximo 500 para atômico, data nunca no futuro', async () => {
    const { initial, schema } = schemaFor('items_create');

    await expect(schema.validate({ ...initial, product_id: '2', quantity: -2 })).rejects.toThrow();
    await expect(schema.validate({ ...initial, product_id: '2', quantity: 2.5 })).resolves.toBeTruthy();
    await expect(schema.validate({ ...initial, product_id: '1', quantity: 2.5 })).rejects.toThrow(i18n.t('chat.forms.validation.atomicInteger'));
    await expect(schema.validate({ ...initial, product_id: '1', quantity: 501 })).rejects.toThrow(i18n.t('chat.forms.validation.batchMax', { count: 500 }));
    await expect(schema.validate({ ...initial, product_id: '1', quantity: 3, produced_at: '2999-01-01' })).rejects.toThrow(i18n.t('chat.forms.validation.dateFuture'));
  });

  it('registrar produção consumindo a receita não passa do que o estoque livre permite', async () => {
    const form = findStockTool('items_create')!.form!;
    const records = { 'products:39': { id: 39, is_atomic: true, components: [{ quantity_required: '0.15', stock_quantity: '1.4', reserved_quantity: '0', expired_quantity: '0' }, { quantity_required: '4', stock_quantity: '353', reserved_quantity: '0', expired_quantity: '0' }] } };
    const initial = toFormValues(form.fields, { product_id: 39 });
    const schema = FORM_VARIANTS.createItems.extendSchema!(buildFormSchema(form.fields, initial, i18n.t, { records, context: {} }), { records, context: {}, t: i18n.t });

    expect(initial.consume_components).toBe(true);
    await expect(schema.validate({ ...initial, quantity: 9 })).resolves.toBeTruthy();
    await expect(schema.validate({ ...initial, quantity: 10 })).rejects.toThrow(i18n.t('chat.forms.validation.producibleMax', { count: 9 }));
    await expect(schema.validate({ ...initial, quantity: 10, consume_components: false })).resolves.toBeTruthy();
  });

  it('editar item: vencimento não pode ser antes da produção, mas pode ficar vazio', async () => {
    const { initial, schema } = schemaFor('item_update', { produced_at: '2026-05-10' });

    await expect(schema.validate({ ...initial, expires_at: '2026-05-01' })).rejects.toThrow(i18n.t('chat.forms.validation.expiresBeforeProduced'));
    await expect(schema.validate({ ...initial, expires_at: '' })).resolves.toBeTruthy();
  });

  it('ajustar quantidade: definir aceita zero, somar exige positivo e subtrair não passa do atual', async () => {
    const { initial, schema } = schemaFor('item_adjust_quantity', {}, { quantity: '10' });

    expect(initial.mode).toBe('add');
    await expect(schema.validate({ mode: 'set', quantity: 0 })).resolves.toBeTruthy();
    await expect(schema.validate({ mode: 'add', quantity: 0 })).rejects.toThrow();
    await expect(schema.validate({ mode: 'subtract', quantity: 11 })).rejects.toThrow(i18n.t('chat.forms.validation.subtractMax', { count: 10 }));
  });

  it('receita: componente atômico só em quantidade inteira', async () => {
    const { initial, schema } = schemaFor('product_create');

    await expect(schema.validate({ ...initial, name: 'Bolo', unit_id: '1', components: [{ id: '1', quantity_required: 0.5 }] })).rejects.toThrow(i18n.t('chat.forms.validation.componentInteger'));
    await expect(schema.validate({ ...initial, name: 'Bolo', unit_id: '1', components: [{ id: '2', quantity_required: 0.5 }] })).resolves.toBeTruthy();
  });

  it('pacote: item a item exige exatamente a quantidade informada e o envio troca a quantidade pela seleção', async () => {
    const { initial, schema } = schemaFor('package_create');
    const row = { product_id: '1', quantity: 2, allocation: 'manual', item_ids: ['7'] };

    await expect(schema.validate({ ...initial, items: [] })).rejects.toThrow(i18n.t('chat.forms.validation.itemsRequired'));
    await expect(schema.validate({ ...initial, items: [row] })).rejects.toThrow(i18n.t('chat.forms.validation.selectionMismatch'));
    await expect(schema.validate({ ...initial, items: [{ ...row, item_ids: ['7', '8'] }] })).resolves.toBeTruthy();

    const prepared = FORM_VARIANTS.package.prepare!({ items: [{ ...row, item_ids: ['7', '8'] }, { product_id: '2', quantity: 3, allocation: 'manual', item_ids: ['9'] }] }, { records: atomicProduct } as any);

    expect(prepared.items).toEqual([
      expect.objectContaining({ product_id: '1', quantity: 2, item_ids: ['7', '8'] }),
      expect.objectContaining({ product_id: '2', quantity: 3, item_ids: [] }),
    ]);
  });
});
