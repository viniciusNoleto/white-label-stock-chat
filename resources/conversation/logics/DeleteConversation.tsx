'use client';

import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { deleteConversationService } from '../services/deleteConversation';

export function useDeleteConversationLogicData({ onSuccess }: { onSuccess: (conversationId: string) => void }) {
  const { t, i18n } = useTranslation();

  const deleteConversationMutation = useMutation({
    mutationFn: (conversationId: string) => deleteConversationService({ conversationId }).then(res => ({ res, conversationId })),
    onSuccess: ({ res, conversationId }) => {
      notifications.show({ message: resolveApiMessage(res.message, i18n.language), color: 'green' });
      onSuccess(conversationId);
    },
    onError: (err: any) => {
      notifications.show({
        title: t('common.notifications.errorTitle'),
        message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('chat.conversations.notifications.deleteError'),
        color: 'red',
      });
    },
  });

  return { deleteConversationMutation };
}

export function DeleteConversationLogicComponent({ logicData, conversationId, title, onCancel }: { logicData: ReturnType<typeof useDeleteConversationLogicData>; conversationId: string; title: string; onCancel: () => void }) {
  const { t } = useTranslation();

  const {
    deleteConversationMutation: { mutate: deleteConversation, isLoading: deleteConversationIsLoading },
  } = logicData;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {t('chat.conversations.delete.confirm', { title })}
      </p>

      <div className="flex justify-end gap-2">
        <FormButton
          variant="subtle"
          color="gray"
          onClick={onCancel}
          disabled={deleteConversationIsLoading}
        >
          {t('common.actions.cancel')}
        </FormButton>

        <FormButton
          color="red"
          loading={deleteConversationIsLoading}
          onClick={() => deleteConversation(conversationId)}
        >
          {t('common.actions.delete')}
        </FormButton>
      </div>
    </div>
  );
}
