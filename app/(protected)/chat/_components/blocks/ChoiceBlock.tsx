'use client';

import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsFor } from '@/src/components/utils/For';
import { useBlockInteractionLogicData } from '@/src/resources/block/logics/BlockInteraction';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { ChoicePayload } from '@/src/shared/chat/blocks';
import { useChat } from '../ChatContext';

export function ChoiceBlock({ block }: { block: IBlock }) {
  const { t } = useTranslation();
  const { busy, updateBlock, sendText } = useChat();

  const payload = block.payload as ChoicePayload;
  const pending = block.status === 'pending';

  const {
    blockInteractionMutation: { mutate: interact, isLoading: interactIsLoading },
  } = useBlockInteractionLogicData({
    blockId: block.id,
    onBlock: (updated) => {
      updateBlock(updated);
      sendText(updated.payload.chosen);
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-800 dark:text-gray-200">
        {payload.question}
      </p>

      <div className="flex flex-wrap gap-2">
        <UtilsFor
          each={payload.options ?? []}
          eachKey={({ item }) => item}
        >
          {({ item }) => (
            <FormButton
              size="xs"
              variant={payload.chosen === item ? 'filled' : 'default'}
              color="primary"
              disabled={!pending || busy || interactIsLoading}
              onClick={() => interact({ action: 'choose', values: { option: item } })}
            >
              {item}
            </FormButton>
          )}
        </UtilsFor>
      </div>

      {!pending && !payload.chosen ? (
        <span className="text-xs text-gray-500">
          {t('chat.blocks.cancelled')}
        </span>
      ) : null}
    </div>
  );
}
