'use client';

import { useRouter } from 'next/navigation';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsIf } from '@/src/components/utils/If';
import { AttributionFooter } from './AttributionFooter';
import { WarehouseBackground } from './WarehouseBackground';

export function StatusShell({ code, icon, titleKey, descriptionKey, onRetry }: { code: string; icon: string; titleKey: string; descriptionKey: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <div className="flex flex-col flex-1 min-h-dvh">
      <main className="relative flex flex-1 items-center justify-center px-6 pb-40">
        <WarehouseBackground />

        <section className="relative flex w-full max-w-md flex-col items-center gap-4 overflow-hidden border border-gray-200 bg-white/80 p-10 text-center backdrop-blur-md dark:border-gray-800 dark:bg-neutral-900/80">
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1.5 bg-hazard-stripes"
          />

          <span className="center-flex size-14 border border-primary-200 text-primary-500 dark:border-primary-900 dark:text-primary-300">
            <Icon
              icon={icon}
              className="size-7"
            />
          </span>

          <span className="font-mono text-xs text-primary-500">
            {code}
          </span>

          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
            {t(titleKey)}
          </h1>

          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t(descriptionKey)}
          </p>

          <div className="flex gap-2">
            <UtilsIf condition={!!onRetry}>
              {() => (
                <FormButton
                  variant="default"
                  leftIcon="lucide:rotate-ccw"
                  onClick={onRetry}
                >
                  {t('status.retry')}
                </FormButton>
              )}
            </UtilsIf>

            <FormButton
              color="primary"
              onClick={() => router.push('/chat')}
              leftIcon="lucide:messages-square"
            >
              {t('status.backToChat')}
            </FormButton>
          </div>
        </section>
      </main>

      <AttributionFooter />
    </div>
  );
}
