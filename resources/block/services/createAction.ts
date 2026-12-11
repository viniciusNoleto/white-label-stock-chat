import { appClient } from '@/src/utils/appClient';
import type { PayloadBody } from '@/src/shared/types/api';
import type { IBlock } from '../models/Block';

export type CreateActionServicePayload = {
  tool: string;
  args: Record<string, any>;
};

export function createActionService({ conversationId, body }: PayloadBody<CreateActionServicePayload> & { conversationId: string }) {
  return appClient.post<IBlock>(`/api/chat/conversations/${conversationId}/actions`, { body });
}
