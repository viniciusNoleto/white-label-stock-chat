import { appClient } from '@/src/utils/appClient';
import type { PayloadBody } from '@/src/shared/types/api';
import type { IBlock } from '../models/Block';

export type SubmitInteractionServicePayload = {
  action: 'confirm' | 'submit' | 'cancel' | 'edit' | 'choose';
  values?: Record<string, any>;
};

export function submitInteractionService({ blockId, body }: PayloadBody<SubmitInteractionServicePayload> & { blockId: string }) {
  return appClient.post<IBlock>(`/api/chat/blocks/${blockId}/interaction`, { body });
}
