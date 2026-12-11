import 'server-only';

import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { messages, type MessageRole, type StoredToolCall } from '@/db/schema';

export type StoredMessage = typeof messages.$inferSelect;

export async function insertMessageRepository(values: { conversation_id: string; role: MessageRole; content: string; tool_calls?: StoredToolCall[] | null; tool_call_id?: string | null; visible?: boolean }) {
  const [row] = await db.insert(messages).values(values).returning();

  return row;
}

export async function listRecentMessagesRepository(conversationId: string, limit: number): Promise<StoredMessage[]> {
  const rows = await db.select().from(messages).where(eq(messages.conversation_id, conversationId)).orderBy(desc(messages.seq)).limit(limit);

  return rows.reverse();
}

export async function listVisibleMessagesRepository(conversationId: string): Promise<StoredMessage[]> {
  return db.select().from(messages).where(and(eq(messages.conversation_id, conversationId), eq(messages.visible, true))).orderBy(asc(messages.seq));
}
