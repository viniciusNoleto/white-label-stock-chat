'use client';

import { Badge } from '@mantine/core';
import type { ArraySchema } from 'yup';
import { formatDate, formatQuantity } from '@/src/utils/format';
import { type FieldOverride, type FormRecords, type FormVariantDefinition, freeStock, isAtomicRef, refRecord } from '../types';

const isManual = (records: FormRecords, row: Record<string, any>) => isAtomicRef(records, row.product_id) && row.allocation === 'manual';

export const packageVariant: FormVariantDefinition = {
  // O que o próprio pacote (em edição) já separou conta como livre para ele e continua escolhível.
  overrides: ({ t, language, state, records, context }) => {
    const rows: Record<string, any>[] = state.items ?? [];
    const ownQuantities: Record<string, number> = context.own_quantities ?? {};
    const ownItemIds = new Set<number>(context.own_item_ids ?? []);
    const overrides: Record<string, FieldOverride> = {};

    rows.forEach((row, index) => {
      const product = refRecord(records, 'products', row.product_id);
      const atomic = !!product?.is_atomic;
      const free = product ? freeStock(product, ownQuantities[product.id] ?? 0) : null;
      const quantity = Number(row.quantity) || 0;
      const path = `items.${index}`;

      overrides[`${path}.product_id`] = {
        exclude: rows.filter((_, other) => other !== index).map(other => other.product_id).filter(Boolean),
        optionLabel: record => t('chat.forms.package.option', { name: record.name, count: formatQuantity(freeStock(record, ownQuantities[record.id] ?? 0), language), unit: record.unit?.abbreviation ?? '' }),
      };

      overrides[`${path}.quantity`] = {
        after: free === null
          ? undefined
          : (
            <Badge
              variant="light"
              color={quantity > free ? 'red' : 'gray'}
            >
              {t('chat.forms.package.free', { count: formatQuantity(free, language), unit: product?.unit?.abbreviation ?? '' })}
            </Badge>
          ),
      };

      overrides[`${path}.allocation`] = {
        hidden: !atomic,
        description: t(row.allocation === 'manual' ? 'chat.forms.descriptions.manualAllocation' : 'chat.forms.descriptions.fefoAllocation'),
      };

      overrides[`${path}.item_ids`] = {
        hidden: !atomic || row.allocation !== 'manual',
        label: t('chat.forms.labels.pickItems', { selected: (row.item_ids ?? []).length, count: quantity }),
        optionFilter: record => Number(record.reserved_quantity) === 0 || ownItemIds.has(record.id),
        optionLabel: record => (record.expires_at
          ? t('chat.forms.package.pickOption', { code: record.code, date: formatDate(record.expires_at, language) })
          : t('chat.forms.package.pickOptionNoExpiration', { code: record.code })),
      };
    });

    return overrides;
  },
  extendSchema: (schema, { t, records }) => schema.shape({
    items: (schema.fields.items as ArraySchema<any[] | undefined, any>).test('selection', t('chat.forms.validation.selectionMismatch'), rows => (rows ?? []).every(row => !isManual(records, row) || (row.item_ids ?? []).length === Number(row.quantity))),
  }),
  // FEFO: a API escolhe os itens (sem item_ids). Item a item: a quantidade é o número de itens escolhidos.
  prepare: (state, { records }) => ({
    ...state,
    items: (state.items ?? []).map((row: Record<string, any>) => (isManual(records, row) ? { ...row, quantity: (row.item_ids ?? []).length } : { ...row, item_ids: [] })),
  }),
};
