import { appClient } from '@/src/utils/appClient';
import type { PayloadBody } from '@/src/shared/types/api';
import type { IBlock } from '../models/Block';

export type QueryBlockServicePayload = {
  page?: number;
  per_page?: number;
};

export function queryBlockService({ blockId, body }: PayloadBody<QueryBlockServicePayload> & { blockId: string }) {
  return appClient.post<IBlock>(`/api/chat/blocks/${blockId}/query`, { body });
}
