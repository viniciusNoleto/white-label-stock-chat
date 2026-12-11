'use client';

import { useTranslation } from 'react-i18next';

export function UtilsBoxLoader({ label }: { label?: string }) {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="flex flex-col items-center gap-3"
    >
      <span
        aria-hidden
        className="loader-box"
      >
        <span className="loader-box-item" />

        <span className="loader-box-flap loader-box-flap-left" />

        <span className="loader-box-flap loader-box-flap-right" />

        <span className="loader-box-body" />
      </span>

      <span className="text-sm text-gray-600 dark:text-gray-400">
        {label ?? t('common.loading')}
      </span>
    </div>
  );
}
