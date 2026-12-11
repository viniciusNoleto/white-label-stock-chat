'use client';

import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { queryBlockService, type QueryBlockServicePayload } from '../services/queryBlock';
import type { IBlock } from '../models/Block';

export function useQueryBlockLogicData({ blockId, onBlock }: { blockId: string; onBlock: (block: IBlock) => void }) {
  const { t, i18n } = useTranslation();

  const queryBlockMutation = useMutation({
    mutationFn: (body: QueryBlockServicePayload) => queryBlockService({ blockId, body }),
    onSuccess: (res) => onBlock(res.data),
    onError: (err: any) => {
      notifications.show({
        title: t('common.notifications.errorTitle'),
        message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('chat.blocks.notifications.error'),
        color: 'red',
      });
    },
  });

  return { queryBlockMutation };
}
