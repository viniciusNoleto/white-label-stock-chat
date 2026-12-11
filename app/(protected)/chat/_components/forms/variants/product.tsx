'use client';

import { type FieldOverride, type FormVariantDefinition, refRecord } from '../types';

export const productVariant: FormVariantDefinition = {
  // Receita: o próprio produto e os componentes já escolhidos não aparecem de novo; atômico só em unidades inteiras.
  overrides: ({ t, state, records, context }) => {
    const rows: Record<string, any>[] = state.components ?? [];
    const self = context.product_id ? [String(context.product_id)] : [];
    const overrides: Record<string, FieldOverride> = {};

    rows.forEach((row, index) => {
      const component = refRecord(records, 'products', row.id);

      overrides[`components.${index}.id`] = { exclude: [...self, ...rows.filter((_, other) => other !== index).map(other => other.id).filter(Boolean)] };
      overrides[`components.${index}.quantity_required`] = { description: component ? t(component.is_atomic ? 'chat.forms.labels.atomic' : 'chat.forms.labels.bulk') : undefined };
    });

    return overrides;
  },
};
