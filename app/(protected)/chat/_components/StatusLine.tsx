'use client';

import { useTranslation } from 'react-i18next';
import type { ChatStatus } from '@/src/resources/conversation/logics/SendMessage';

export function StatusLine({ status, queuePosition, tool }: { status: ChatStatus; queuePosition: number; tool: string | null }) {
  const { t } = useTranslation();

  const text = status === 'queued'
    ? t('chat.status.queued', { position: queuePosition })
    : status === 'tool' && tool
      ? t('chat.status.tool', { tool: t(`tools.${tool}`) })
      : t('chat.status.thinking');

  return (
    <div
      role="status"
      className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400"
    >
      <span
        aria-hidden
        className="relative h-1.5 w-12 overflow-hidden bg-conveyor-belt animate-conveyor-belt"
      />

      {text}
    </div>
  );
}
