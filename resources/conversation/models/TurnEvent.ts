import type { ApiMessage } from '@/src/shared/types/api';
import type { IBlock } from '@/src/resources/block/models/Block';

export type ITurnEvent =
  | { type: 'queued'; position: number }
  | { type: 'status'; status: 'thinking' | 'tool'; tool?: string }
  | { type: 'token'; text: string }
  | { type: 'message'; message: { id: number; seq: number; role: 'assistant'; content: string; created_at: string } }
  | { type: 'block'; block: IBlock }
  | { type: 'done' }
  | { type: 'error'; message: ApiMessage };
