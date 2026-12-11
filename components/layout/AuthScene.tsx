'use client';

import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { AttributionFooter } from './AttributionFooter';
import { BrandMark } from './BrandMark';
import { ColorSchemeSwitcher } from './ColorSchemeSwitcher';
import { FlowDiagram } from './FlowDiagram';
import { LanguageSwitcher } from './LanguageSwitcher';
import { WarehouseBackground } from './WarehouseBackground';

const BARCODE_BARS = [2, 1, 1, 3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2];

export function AuthScene({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      <div className="relative flex flex-1 flex-col">
        <WarehouseBackground />

        <div className="relative flex justify-end gap-2.5 p-4">
          <LanguageSwitcher />

          <ColorSchemeSwitcher />
        </div>

        <main className="relative flex flex-1 items-center justify-center px-6 pt-4 pb-40">
          <div className="grid w-full max-w-6xl items-center gap-16 lg:grid-cols-[1fr_28rem]">
            <section className="hidden flex-col gap-8 lg:flex">
              <span className="inline-flex w-fit items-center gap-2 border border-primary-200 bg-white/70 px-3 py-1 text-xs font-medium text-primary-600 backdrop-blur-sm dark:border-primary-900 dark:bg-neutral-900/70 dark:text-primary-300">
                <Icon
                  icon="lucide:messages-square"
                  className="size-3.5"
                />

                {t('auth.showcase.eyebrow')}
              </span>

              <div className="flex flex-col gap-4">
                <h2 className="max-w-xl text-4xl font-bold leading-tight tracking-tight text-gray-900 dark:text-gray-100">
                  {t('auth.showcase.title')}
                </h2>

                <p className="max-w-lg text-base leading-relaxed text-gray-600 dark:text-gray-400">
                  {t('auth.showcase.description')}
                </p>
              </div>

              <FlowDiagram className="max-w-xl" />
            </section>

            <section className="relative mx-auto flex w-full max-w-md flex-col gap-6 overflow-hidden border border-gray-200 bg-white/80 p-8 pt-10 backdrop-blur-md sm:p-10 sm:pt-12 dark:border-gray-800 dark:bg-neutral-900/80">
              <span
                aria-hidden
                className="absolute inset-x-0 top-0 h-1.5 bg-hazard-stripes"
              />

              <div className="flex items-center justify-between gap-4">
                <BrandMark />

                <span
                  aria-hidden
                  className="flex h-7 items-stretch gap-0.5 opacity-50"
                >
                  <UtilsFor each={BARCODE_BARS}>
                    {({ item }) => (
                      <span
                        className="bg-gray-800 dark:bg-gray-300"
                        style={{ width: item }}
                      />
                    )}
                  </UtilsFor>
                </span>
              </div>

              {children}
            </section>
          </div>
        </main>
      </div>

      <AttributionFooter />
    </div>
  );
}
