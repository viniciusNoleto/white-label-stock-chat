'use client';

import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import { useBlockInteractionLogicData } from '@/src/resources/block/logics/BlockInteraction';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { FormPayload } from '@/src/shared/chat/blocks';
import { useChat } from '../ChatContext';
import { DynamicForm } from '../forms/DynamicForm';
import { ErrorNotice } from './ErrorNotice';
import { ResultSection } from './ResultSection';

export function FormBlock({ block }: { block: IBlock }) {
  const { t } = useTranslation();
  const { updateBlock } = useChat();

  const payload = block.payload as FormPayload;

  const {
    blockInteractionMutation: { mutate: interact, isLoading: interactIsLoading },
  } = useBlockInteractionLogicData({ blockId: block.id, onBlock: updateBlock });

  return (
    <UtilsIf
      cases={[
        {
          condition: block.status === 'done' && !!payload.result,
          content: () => (
            <ResultSection
              block={block}
              result={payload.result!}
            />
          ),
        },
        {
          condition: block.status === 'cancelled',
          content: () => (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('chat.blocks.cancelled')}
            </p>
          ),
        },
        {
          content: () => (
            <div className="flex flex-col gap-4">
              <UtilsIf condition={!!payload.error}>
                {() => <ErrorNotice error={payload.error!} />}
              </UtilsIf>

              <DynamicForm
                fields={payload.form.fields}
                values={payload.values ?? {}}
                context={payload.context}
                locked={payload.locked}
                variant={payload.form.variant}
                warning={payload.irreversible ? t('chat.blocks.irreversible') : undefined}
                submitLabel={t(payload.form.submitKey ?? 'chat.blocks.submit')}
                submitIcon={payload.form.submitIcon}
                loading={interactIsLoading}
                onSubmit={values => interact({ action: 'submit', values })}
                onCancel={() => interact({ action: 'cancel' })}
              />
            </div>
          ),
        },
      ]}
    />
  );
}
