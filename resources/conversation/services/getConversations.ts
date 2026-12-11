import { appClient } from '@/src/utils/appClient';
import type { QueryFnCtx } from '@/src/shared/types/tanstack';
import type { IConversation } from '../models/Conversation';

export const GET_CONVERSATIONS_KEY = ['get-conversations'];

export function getConversationsService({ signal }: QueryFnCtx = {}) {
  return appClient.get<IConversation[]>('/api/chat/conversations', { signal });
}
