'use client';

import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { useBlockInteractionLogicData } from '@/src/resources/block/logics/BlockInteraction';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { ConfirmLine, ConfirmPayload } from '@/src/shared/chat/blocks';
import { useChat } from '../ChatContext';
import { DeliverSummary, deliveryShortage } from './DeliverSummary';
import { ErrorNotice } from './ErrorNotice';
import { ResultSection } from './ResultSection';

function lineValue(line: ConfirmLine, t: (key: string) => string) {
  if (line.value === null || line.value === '') return '—';
  if (typeof line.value === 'boolean') return t(line.value ? 'common.yes' : 'common.no');
  if (line.enumName) return t(`enums.${line.enumName}.${line.value}`);
  return String(line.value);
}

export function ConfirmBlock({ block }: { block: IBlock }) {
  const { t } = useTranslation();
  const { updateBlock } = useChat();

  const payload = block.payload as ConfirmPayload;

  const {
    blockInteractionMutation: { mutate: interact, isLoading: interactIsLoading, variables },
  } = useBlockInteractionLogicData({ blockId: block.id, onBlock: updateBlock });

  const loadingAction = interactIsLoading ? variables?.action : null;

  const deliverItems = payload.variant === 'deliverPackage' ? (payload.context?.items ?? []) : [];

  const blocked = deliveryShortage(deliverItems);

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

              <UtilsIf condition={!!payload.messageKey}>
                {() => (
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    {t(payload.messageKey!, { name: block.subject ?? '' })}
                  </p>
                )}
              </UtilsIf>

              <UtilsIf condition={payload.variant === 'deliverPackage'}>
                {() => <DeliverSummary items={deliverItems} />}
              </UtilsIf>

              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <UtilsFor
                  each={payload.lines ?? []}
                  eachKey={({ item }) => item.field}
                >
                  {({ item }) => (
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-xs text-gray-500 dark:text-gray-400">
                        {t(`fields.${item.field}`)}
                      </dt>

                      <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
                        {lineValue(item, t)}
                      </dd>
                    </div>
                  )}
                </UtilsFor>
              </dl>

              <UtilsIf condition={!!payload.irreversible && !payload.messageKey}>
                {() => (
                  <p className="border-l-2 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
                    {t('chat.blocks.irreversible')}
                  </p>
                )}
              </UtilsIf>

              <div className="flex flex-wrap justify-end gap-2">
                <FormButton
                  variant="subtle"
                  color="gray"
                  disabled={interactIsLoading}
                  loading={loadingAction === 'cancel'}
                  onClick={() => interact({ action: 'cancel' })}
                >
                  {t('common.actions.cancel')}
                </FormButton>

                <UtilsIf condition={payload.editable !== false}>
                  {() => (
                    <FormButton
                      variant="default"
                      leftIcon="lucide:pencil"
                      disabled={interactIsLoading}
                      loading={loadingAction === 'edit'}
                      onClick={() => interact({ action: 'edit' })}
                    >
                      {t('common.actions.edit')}
                    </FormButton>
                  )}
                </UtilsIf>

                <FormButton
                  color={payload.destructive ? 'red' : 'primary'}
                  leftIcon="lucide:check"
                  disabled={interactIsLoading || blocked}
                  loading={loadingAction === 'confirm'}
                  onClick={() => interact({ action: 'confirm' })}
                >
                  {t(payload.confirmLabelKey ?? 'chat.blocks.confirm')}
                </FormButton>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
