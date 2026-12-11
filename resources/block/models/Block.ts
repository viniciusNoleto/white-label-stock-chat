import type { ToolInteraction } from '@/shared/chat/blocks';
import type { EBlockKind } from '../enums/BlockKind';
import type { EBlockStatus } from '../enums/BlockStatus';

export interface IBlock {
  id: string;
  kind: `${EBlockKind}`;
  tool: string;
  status: `${EBlockStatus}`;
  interaction?: ToolInteraction;
  subject?: string | null;
  args: Record<string, any>;
  payload: Record<string, any>;
  created_at: string;
}
