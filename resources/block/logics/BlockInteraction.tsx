'use client';

import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { submitInteractionService, type SubmitInteractionServicePayload } from '../services/submitInteraction';
import type { IBlock } from '../models/Block';

export function useBlockInteractionLogicData({ blockId, onBlock }: { blockId: string; onBlock: (block: IBlock) => void }) {
  const { t, i18n } = useTranslation();

  const blockInteractionMutation = useMutation({
    mutationFn: (body: SubmitInteractionServicePayload) => submitInteractionService({ blockId, body }),
    onSuccess: (res, body) => {
      onBlock(res.data);

      if (body.action === 'confirm' || body.action === 'submit') {
        notifications.show({ message: t('chat.blocks.notifications.done'), color: 'green' });
      }
    },
    onError: (err: any) => {
      if (err?.data?.id) onBlock(err.data);

      notifications.show({
        title: t('common.notifications.errorTitle'),
        message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('chat.blocks.notifications.error'),
        color: 'red',
      });
    },
  });

  return { blockInteractionMutation };
}
