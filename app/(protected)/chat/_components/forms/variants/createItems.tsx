'use client';

import { UtilsFor } from '@/src/components/utils/For';
import { cn } from '@/src/libs/utils';
import { formatDate, formatQuantity } from '@/src/utils/format';
import type { NumberSchema } from 'yup';
import { type FormVariantDefinition, type VariantEnv, addDaysISO, freeStock, maxProducible, refRecord, roundQuantity } from '../types';

function selectedProduct({ records, state }: VariantEnv) {
  return refRecord(records, 'products', state.product_id);
}

function ConsumePanel({ product, quantity, env }: { product: Record<string, any>; quantity: number; env: VariantEnv }) {
  const { t, language } = env;
  const max = maxProducible(product) ?? 0;

  return (
    <div className="flex flex-col gap-2 border border-gray-200 p-3 dark:border-neutral-800">
      <ul className="flex flex-col gap-1.5">
        <UtilsFor
          each={product.components as any[]}
          eachKey={({ item }) => item.id}
        >
          {({ item }) => {
            const required = roundQuantity(Number(item.quantity_required) * quantity);
            const free = roundQuantity(freeStock(item));

            return (
              <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                <span className="truncate">
                  {item.name}
                </span>

                <span className={cn('font-mono text-xs tabular-nums', free >= required ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                  {t('chat.forms.consume.line', { required: formatQuantity(required, language), free: formatQuantity(free, language) })}
                </span>
              </li>
            );
          }}
        </UtilsFor>
      </ul>

      <p className={cn('text-sm font-medium', quantity > max && 'text-red-600 dark:text-red-400')}>
        {t('chat.forms.consume.max', { count: max, formatted: formatQuantity(max, language, product.unit?.abbreviation) })}
      </p>
    </div>
  );
}

function expirationHint(env: VariantEnv, product: Record<string, any> | null) {
  const { t, language, state } = env;

  if (!product) return undefined;
  if (!product.shelf_life_days) return t('chat.forms.descriptions.noExpiration');
  if (!state.produced_at) return undefined;

  return t('chat.forms.descriptions.expiresOn', { date: formatDate(addDaysISO(state.produced_at, product.shelf_life_days), language), count: product.shelf_life_days });
}

export const createItemsVariant: FormVariantDefinition = {
  overrides: (env) => {
    const { t, state } = env;
    const product = selectedProduct(env);
    const bulk = product?.is_atomic === false;
    const hasRecipe = !!product?.components?.length;

    return {
      quantity: {
        label: t(bulk ? 'chat.forms.labels.bulkQuantity' : 'chat.forms.labels.atomicQuantity', { unit: product?.unit?.abbreviation ?? '' }),
        description: t(bulk ? 'chat.forms.descriptions.bulkQuantity' : 'chat.forms.descriptions.atomicQuantity'),
      },
      produced_at: { description: expirationHint(env, product) },
      consume_components: {
        hidden: !hasRecipe,
        after: hasRecipe && state.consume_components
          ? (
            <ConsumePanel
              product={product!}
              quantity={Number(state.quantity) || 0}
              env={env}
            />
          )
          : undefined,
      },
    };
  },
  // Consumindo a receita, a API recusa produzir mais do que o estoque livre dos componentes permite.
  extendSchema: (schema, { t, records }) => schema.shape({
    quantity: (schema.fields.quantity as NumberSchema<number | null | undefined>).test('producible', function (value) {
      const product = refRecord(records, 'products', this.parent.product_id);
      const max = this.parent.consume_components && product ? maxProducible(product) : null;

      if (value == null || max === null || value <= max) return true;

      return this.createError({ message: t('chat.forms.validation.producibleMax', { count: max }) });
    }),
  }),
  // Produto com receita: consumir do estoque é o padrão sempre que o produto é escolhido (o usuário pode desmarcar).
  sync: (env, memo) => {
    const product = selectedProduct(env);

    if (!product || memo.productId === product.id) return;

    memo.productId = product.id;
    env.setValue('consume_components', (product.components ?? []).length > 0);
  },
  prepare: (state, env) => ({ ...state, consume_components: !!state.consume_components && !!selectedProduct(env)?.components?.length }),
};
