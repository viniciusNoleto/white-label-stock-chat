'use client';

import { Icon } from '@iconify/react';
import { UtilsIf } from '@/src/components/utils/If';

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon?: string; actions?: React.ReactNode }) {
  return (
    <header className="relative block shrink-0 overflow-hidden border-b border-gray-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <div
        aria-hidden
        className="absolute inset-0 bg-blueprint mask-[linear-gradient(to_left,black_10%,transparent_75%)]"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-4">
          <UtilsIf condition={!!icon}>
            {() => (
              <span
                aria-hidden
                className="center-flex size-10 shrink-0 border border-primary-200 bg-white text-primary-500 dark:border-primary-900 dark:bg-neutral-900 dark:text-primary-300"
              >
                <Icon
                  icon={icon!}
                  className="size-[18px]"
                />
              </span>
            )}
          </UtilsIf>

          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="truncate text-lg font-semibold tracking-tight text-gray-900 sm:text-xl dark:text-gray-100">
              {title}
            </h1>

            <UtilsIf condition={!!subtitle}>
              {() => (
                <p className="text-[13px] text-gray-600 dark:text-gray-400">
                  {subtitle}
                </p>
              )}
            </UtilsIf>
          </div>
        </div>

        {actions}
      </div>
    </header>
  );
}
