'use client';

import { Icon } from '@iconify/react';
import { Modal } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { FormPayload } from '@/src/shared/chat/blocks';
import { BlockBody } from './BlockRenderer';
import { toolIcon } from './toolIcon';

const WIDE_VARIANTS = new Set(['product', 'package']);

function modalSize(block: IBlock) {
  if (block.kind === 'view') return 'xl';
  if (block.kind === 'form' && WIDE_VARIANTS.has((block.payload as FormPayload).form?.variant ?? '')) return 'xl';
  return 'lg';
}

export function ActionModal({ block, onClose }: { block: IBlock | null; onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <Modal
      opened={!!block}
      onClose={onClose}
      size={block ? modalSize(block) : 'lg'}
      title={(
        <UtilsIf condition={!!block}>
          {() => (
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="center-flex size-7 shrink-0 border border-primary-200 text-primary-500 dark:border-primary-900 dark:text-primary-300">
                <Icon
                  icon={block!.kind === 'error' ? 'lucide:triangle-alert' : toolIcon(block!.tool)}
                  className="size-4"
                />
              </span>

              <span className="truncate font-semibold">
                {t(`tools.${block!.tool}`)}
              </span>

              <UtilsIf condition={!!block!.subject}>
                {() => (
                  <span className="truncate text-sm font-normal text-gray-500 dark:text-gray-400">
                    {`· ${block!.subject}`}
                  </span>
                )}
              </UtilsIf>
            </span>
          )}
        </UtilsIf>
      )}
    >
      <UtilsIf condition={!!block}>
        {() => <BlockBody block={block!} />}
      </UtilsIf>
    </Modal>
  );
}
