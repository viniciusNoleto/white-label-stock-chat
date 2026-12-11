import { appClient } from '@/src/utils/appClient';
import { instantiate } from '@/src/utils/instantiate';
import type { QueryFnCtx } from '@/src/shared/types/tanstack';
import { ConversationDetail, type IConversationDetail } from '../models/Timeline';

export const GET_CONVERSATION_KEY = (conversationId: string) => ['get-conversation', conversationId];

export function getConversationService({ signal, conversationId }: QueryFnCtx & { conversationId: string }) {
  return appClient.get<IConversationDetail>(`/api/chat/conversations/${conversationId}`, { signal }).then(instantiate(ConversationDetail));
}
