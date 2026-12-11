import 'server-only';

import { listBlocksRepository } from '@/src/resources/conversation/repositories/blocks';
import { listVisibleMessagesRepository } from '@/src/resources/conversation/repositories/messages';
import type { ITimelineEntry } from '@/src/resources/conversation/models/Timeline';
import { toBlockDto } from './blocks';

export async function buildTimeline(conversationId: string): Promise<ITimelineEntry[]> {
  const [messages, blocks] = await Promise.all([listVisibleMessagesRepository(conversationId), listBlocksRepository(conversationId)]);

  const entries: ITimelineEntry[] = [
    ...messages
      .filter(message => message.role === 'user' || message.role === 'assistant')
      .map(message => ({ type: 'message' as const, id: message.id, seq: message.seq, role: message.role as 'user' | 'assistant', content: message.content, created_at: message.created_at.toISOString() })),
    ...blocks
      .filter(block => (block.payload as Record<string, unknown>)?.surface !== 'modal')
      .map(block => ({ type: 'block' as const, seq: block.seq, block: toBlockDto(block) })),
  ];

  return entries.sort((a, b) => a.seq - b.seq);
}
