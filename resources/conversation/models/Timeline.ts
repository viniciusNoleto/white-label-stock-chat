import type { IBlock } from '@/src/resources/block/models/Block';
import type { IConversation } from './Conversation';

export interface ITimelineMessage {
  type: 'message';
  id: number;
  seq: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ITimelineBlock {
  type: 'block';
  seq: number;
  block: IBlock;
}

export type ITimelineEntry = ITimelineMessage | ITimelineBlock;

export interface IConversationDetail {
  conversation: IConversation;
  timeline?: ITimelineEntry[];
}

export class ConversationDetail {
  conversation!: IConversation;
  timeline!: ITimelineEntry[];

  constructor(data: IConversationDetail) {
    Object.assign(this, data);
    this.timeline = data.timeline ?? [];
  }
}
