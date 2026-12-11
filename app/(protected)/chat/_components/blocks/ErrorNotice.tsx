'use client';

import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import type { BlockError } from '@/src/shared/chat/blocks';

export function ErrorNotice({ error }: { error: BlockError }) {
  const { t, i18n } = useTranslation();

  return (
    <div
      role="alert"
      className="flex flex-col gap-1 border-l-2 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200"
    >
      <span>
        {resolveApiMessage(error.message, i18n.language)}
      </span>

      <UtilsIf condition={!!error.requestId}>
        {() => (
          <span className="font-mono text-[11px] opacity-70">
            {t('chat.blocks.requestId', { id: error.requestId })}
          </span>
        )}
      </UtilsIf>
    </div>
  );
}
