'use client';

import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { cn } from '@/src/libs/utils';

const STATIONS = [
  { icon: 'lucide:message-square-text', labelKey: 'flow.ask' },
  { icon: 'lucide:cpu', labelKey: 'flow.understand' },
  { icon: 'lucide:clipboard-check', labelKey: 'flow.confirm' },
  { icon: 'lucide:warehouse', labelKey: 'flow.stock' },
];

export function FlowDiagram({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <ol
      aria-label={t('flow.label')}
      className={cn('flex items-start border border-gray-200 bg-white/50 p-6 backdrop-blur-sm dark:border-gray-800 dark:bg-neutral-900/50', className)}
    >
      <UtilsFor
        each={STATIONS}
        eachKey={({ item }) => item.labelKey}
      >
        {({ item, index }) => (
          <li className={cn('flex items-start', index < STATIONS.length - 1 && 'flex-1')}>
            <div className="flex w-18 shrink-0 flex-col items-center gap-2 text-center sm:w-20">
              <span className="center-flex size-12 border border-primary-200 bg-white/80 text-primary-500 dark:border-primary-900 dark:bg-neutral-900/80 dark:text-primary-300">
                <Icon
                  icon={item.icon}
                  className="size-[22px]"
                />
              </span>

              <span className="font-mono text-[10px] text-primary-500/80 dark:text-primary-300/80">
                {`0${index + 1}`}
              </span>

              <span className="text-[11px] font-medium text-gray-700 sm:text-xs dark:text-gray-300">
                {t(item.labelKey)}
              </span>
            </div>

            <UtilsIf condition={index < STATIONS.length - 1}>
              {() => (
                <span
                  aria-hidden
                  className="relative mt-6 h-0.5 flex-1 bg-flow-dash animate-flow-dash"
                >
                  <span
                    className="absolute top-1/2 size-2 -translate-y-1/2 bg-primary-500 animate-flow-packet dark:bg-primary-400"
                    style={{ animationDelay: `${index * -700}ms` }}
                  />
                </span>
              )}
            </UtilsIf>
          </li>
        )}
      </UtilsFor>
    </ol>
  );
}
