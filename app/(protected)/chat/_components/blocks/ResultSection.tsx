'use client';

import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { ViewPayload } from '@/src/shared/chat/blocks';
import { ViewRenderer } from '../views/ViewRenderer';

export function ResultSection({ block, result }: { block: IBlock; result: ViewPayload }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-300">
        <Icon
          icon="lucide:circle-check"
          className="size-4"
        />

        {t('chat.blocks.done')}
      </p>

      <ViewRenderer
        block={block}
        payload={result}
      />
    </div>
  );
}
