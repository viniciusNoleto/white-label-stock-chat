import { appClient } from '@/src/utils/appClient';

export function deleteConversationService({ conversationId }: { conversationId: string }) {
  return appClient.delete<null>(`/api/chat/conversations/${conversationId}`);
}
