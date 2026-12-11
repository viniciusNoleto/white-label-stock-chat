'use client';

import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { FlowDiagram } from '@/src/components/layout/FlowDiagram';

const PROMPTS = [
  { icon: 'lucide:layout-dashboard', key: 'dashboard' },
  { icon: 'lucide:calendar-x', key: 'expiring' },
  { icon: 'lucide:package-plus', key: 'produce' },
  { icon: 'lucide:box', key: 'newProduct' },
  { icon: 'lucide:truck', key: 'packages' },
  { icon: 'lucide:trash-2', key: 'losses' },
];

export function QuickPrompts({ disabled, onPick }: { disabled: boolean; onPick: (text: string) => void }) {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
          {t('chat.empty.title')}
        </h2>

        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t('chat.empty.description')}
        </p>
      </div>

      <FlowDiagram />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <UtilsFor
          each={PROMPTS}
          eachKey={({ item }) => item.key}
        >
          {({ item }) => (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(t(`chat.prompts.${item.key}`))}
              className="group flex items-center gap-3 border border-gray-200 bg-white px-4 py-3 text-left text-sm text-gray-700 transition-colors hover:border-primary-300 hover:bg-primary-500/5 disabled:opacity-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300 dark:hover:border-primary-800"
            >
              <Icon
                icon={item.icon}
                className="size-[18px] shrink-0 text-primary-500"
              />

              <span className="flex-1">
                {t(`chat.prompts.${item.key}`)}
              </span>

              <Icon
                icon="lucide:arrow-right"
                className="size-4 text-gray-400 transition-transform group-hover:translate-x-0.5"
              />
            </button>
          )}
        </UtilsFor>
      </div>
    </div>
  );
}
