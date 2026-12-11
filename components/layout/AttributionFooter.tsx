'use client';

import { useTranslation } from 'react-i18next';
import { cn } from '@/src/libs/utils';
import { AUTHOR_LINKEDIN_URL, AUTHOR_NAME } from '@/src/shared/constants/brand';

export function AttributionFooter({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <footer className={cn('flex items-center justify-center shrink-0 py-4 px-6 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-800 bg-stone-50/80 dark:bg-neutral-950/80 backdrop-blur-sm', className)}>
      <span>
        {t('footer.createdBy')}
        {' '}
        <a
          href={AUTHOR_LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-gray-700 dark:hover:text-gray-200"
        >
          {AUTHOR_NAME}
        </a>
      </span>
    </footer>
  );
}
