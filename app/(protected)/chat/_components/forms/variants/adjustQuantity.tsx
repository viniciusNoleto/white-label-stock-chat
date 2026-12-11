'use client';

import { Icon } from '@iconify/react';
import type { NumberSchema } from 'yup';
import { formatQuantity } from '@/src/utils/format';
import { type FormVariantDefinition, roundQuantity } from '../types';

function nextQuantity(mode: string, current: number, amount: number) {
  if (mode === 'add') return roundQuantity(current + amount);
  if (mode === 'subtract') return roundQuantity(current - amount);
  return amount;
}

function SetWarning({ t }: { t: (key: string) => string }) {
  return (
    <div
      role="alert"
      className="flex gap-3 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
    >
      <Icon
        icon="lucide:triangle-alert"
        className="mt-0.5 size-[18px] shrink-0"
      />

      <div className="flex flex-col gap-1.5">
        <p className="font-medium">
          {t('chat.forms.adjust.setWarning.title')}
        </p>

        <p>
          {t('chat.forms.adjust.setWarning.body')}
        </p>

        <p>
          {t('chat.forms.adjust.setWarning.advice')}
        </p>
      </div>
    </div>
  );
}

export const adjustQuantityVariant: FormVariantDefinition = {
  before: ({ t, language, context, state }) => (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {t(`chat.forms.adjust.description.${state.mode ?? 'add'}`, { name: context.code ?? '' })}
      </p>

      <p className="text-sm font-medium tabular-nums">
        {t('chat.forms.adjust.current', { count: formatQuantity(context.quantity, language, context.unit) })}
      </p>
    </div>
  ),
  overrides: ({ t, language, context, state }) => {
    const set = state.mode === 'set';

    return {
      mode: { after: set ? <SetWarning t={t} /> : undefined },
      quantity: {
        label: t(set ? 'chat.forms.labels.setQuantity' : 'chat.forms.labels.amount'),
        after: (
          <p
            className="text-sm text-gray-600 dark:text-gray-300"
            aria-live="polite"
          >
            {t('chat.forms.adjust.preview', { count: formatQuantity(nextQuantity(state.mode, Number(context.quantity ?? 0), Number(state.quantity) || 0), language, context.unit) })}
          </p>
        ),
      },
    };
  },
  // Definir aceita 0; somar/subtrair precisam de valor positivo, e a subtração não passa do estoque atual (a API também recusa).
  extendSchema: (schema, { t, context }) => {
    const current = Number(context.quantity ?? 0);

    return schema.shape({
      quantity: (schema.fields.quantity as NumberSchema<number | null | undefined>)
        .test('positive', t('chat.forms.validation.positive'), function (value) {
          return value == null || this.parent.mode === 'set' || value > 0;
        })
        .test('max', t('chat.forms.validation.subtractMax', { count: current }), function (value) {
          return value == null || this.parent.mode !== 'subtract' || value <= current;
        }),
    });
  },
  sync: ({ state, context, setValue }, memo) => {
    if (memo.mode === state.mode) return;

    const changed = memo.mode !== undefined;
    memo.mode = state.mode;

    if (changed) setValue('quantity', state.mode === 'set' ? Number(context.quantity ?? 0) : '');
  },
};
