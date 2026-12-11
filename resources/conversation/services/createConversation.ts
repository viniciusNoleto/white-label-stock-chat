import { appClient } from '@/src/utils/appClient';
import type { PayloadBody } from '@/src/shared/types/api';
import type { IConversation } from '../models/Conversation';

export type CreateConversationServicePayload = {
  title?: string;
};

export function createConversationService({ body }: PayloadBody<CreateConversationServicePayload>) {
  return appClient.post<IConversation>('/api/chat/conversations', { body });
}
