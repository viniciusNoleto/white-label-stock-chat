'use client';

import { Icon } from '@iconify/react';
import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import { cn } from '@/src/libs/utils';
import type { IBlock } from '@/src/resources/block/models/Block';
import { toolIcon } from './toolIcon';

const STATUS_COLORS: Record<IBlock['status'], string> = {
  done: 'green',
  pending: 'primary',
  cancelled: 'gray',
  failed: 'red',
};

export function BlockCard({ block, children, flush = false }: { block: IBlock; children: React.ReactNode; flush?: boolean }) {
  const { t } = useTranslation();

  const showStatus = block.kind !== 'view';

  return (
    <section
      data-block-kind={block.kind}
      data-block-tool={block.tool}
      className={cn(
        'animate-block-enter border bg-white dark:bg-neutral-900',
        block.kind === 'error' ? 'border-red-300 dark:border-red-900' : 'border-gray-200 dark:border-neutral-800',
        block.status === 'cancelled' && 'opacity-70',
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-2.5 dark:border-neutral-800">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="center-flex size-7 shrink-0 border border-primary-200 text-primary-500 dark:border-primary-900 dark:text-primary-300">
            <Icon
              icon={block.kind === 'error' ? 'lucide:triangle-alert' : toolIcon(block.tool)}
              className="size-4"
            />
          </span>

          <span className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">
            {t(`tools.${block.tool}`)}
          </span>

          <UtilsIf condition={!!block.subject}>
            {() => (
              <span className="truncate text-sm text-gray-500 dark:text-gray-400">
                {`· ${block.subject}`}
              </span>
            )}
          </UtilsIf>
        </div>

        <UtilsIf condition={showStatus}>
          {() => (
            <Badge color={STATUS_COLORS[block.status]}>
              {t(`chat.blocks.status.${block.status}`)}
            </Badge>
          )}
        </UtilsIf>
      </header>

      <div className={cn(!flush && 'p-4')}>
        {children}
      </div>
    </section>
  );
}
