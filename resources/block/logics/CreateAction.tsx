'use client';

import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { createActionService, type CreateActionServicePayload } from '../services/createAction';
import type { IBlock } from '../models/Block';

export function useCreateActionLogicData({ conversationId, onBlock }: { conversationId: string | null; onBlock: (block: IBlock) => void }) {
  const { t, i18n } = useTranslation();

  const createActionMutation = useMutation({
    mutationFn: (body: CreateActionServicePayload) => createActionService({ conversationId: conversationId!, body }),
    onSuccess: (res) => onBlock(res.data),
    onError: (err: any) => {
      notifications.show({
        title: t('common.notifications.errorTitle'),
        message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('chat.blocks.notifications.error'),
        color: 'red',
      });
    },
  });

  return { createActionMutation };
}
