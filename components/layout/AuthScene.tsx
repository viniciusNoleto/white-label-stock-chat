'use client';

import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { AttributionFooter } from './AttributionFooter';
import { BrandMark } from './BrandMark';
import { ColorSchemeSwitcher } from './ColorSchemeSwitcher';
import { LanguageSwitcher } from './LanguageSwitcher';
import { WarehouseBackground } from './WarehouseBackground';

const FLOW_STEPS = [
  { icon: 'lucide:message-square-text', labelKey: 'flow.ask' },
  { icon: 'lucide:cpu', labelKey: 'flow.understand' },
  { icon: 'lucide:clipboard-check', labelKey: 'flow.confirm' },
  { icon: 'lucide:warehouse', labelKey: 'flow.stock' },
];

export function AuthScene({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      <div className="relative flex flex-1 flex-col">
        <WarehouseBackground />

        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2.5 p-4">
          <BrandMark />

          <div className="flex gap-2.5">
            <LanguageSwitcher />

            <ColorSchemeSwitcher />
          </div>
        </div>

        <main className="relative grid flex-1 grid-rows-[1fr_auto_1fr] justify-items-center gap-8 px-6 pt-20 pb-10">
          <div className="flex max-w-xl flex-col items-center gap-3 self-end text-center">
            <span className="inline-flex items-center gap-2 border border-primary-200 bg-white/70 px-3 py-1 text-xs font-medium text-primary-600 backdrop-blur-sm dark:border-primary-900 dark:bg-neutral-900/70 dark:text-primary-300">
              <Icon
                icon="lucide:messages-square"
                className="size-3.5"
              />

              {t('auth.showcase.eyebrow')}
            </span>

            <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl dark:text-gray-100">
              {t('auth.showcase.title')}
            </h2>

            <p className="hidden text-sm leading-relaxed text-gray-600 sm:block dark:text-gray-400">
              {t('auth.showcase.description')}
            </p>
          </div>

          <section className="relative flex w-full max-w-md flex-col border border-gray-200 bg-white/85 backdrop-blur-md dark:border-gray-800 dark:bg-neutral-900/85">
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 w-1.5 bg-hazard-stripes"
            />

            <div className="flex items-center gap-2 border-b border-gray-200 py-2.5 pr-5 pl-7 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <span
                aria-hidden
                className="size-2 animate-pulse bg-green-500"
              />

              {t('auth.showcase.online')}
            </div>

            <div className="flex flex-col gap-6 py-8 pr-8 pl-10 sm:py-9 sm:pr-10 sm:pl-12">
              {children}
            </div>
          </section>

          <ol
            aria-label={t('flow.label')}
            className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 self-start text-xs text-gray-600 dark:text-gray-400"
          >
            <UtilsFor
              each={FLOW_STEPS}
              eachKey={({ item }) => item.labelKey}
            >
              {({ item, index }) => (
                <li className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5">
                    <Icon
                      icon={item.icon}
                      className="size-3.5 text-primary-500 dark:text-primary-300"
                    />

                    {t(item.labelKey)}
                  </span>

                  <UtilsIf condition={index < FLOW_STEPS.length - 1}>
                    {() => (
                      <Icon
                        aria-hidden
                        icon="lucide:chevron-right"
                        className="size-3 text-gray-400 dark:text-gray-500"
                      />
                    )}
                  </UtilsIf>
                </li>
              )}
            </UtilsFor>
          </ol>
        </main>
      </div>

      <AttributionFooter />
    </div>
  );
}
