import 'server-only';

import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { conversations } from '@/db/schema';
import type { IConversation } from '../models/Conversation';

function toConversation(row: typeof conversations.$inferSelect): IConversation {
  return { id: row.id, title: row.title, created_at: row.created_at.toISOString(), updated_at: row.updated_at.toISOString() };
}

export async function listConversationsRepository(userId: number): Promise<IConversation[]> {
  const rows = await db.select().from(conversations).where(eq(conversations.user_id, userId)).orderBy(desc(conversations.updated_at)).limit(100);

  return rows.map(toConversation);
}

export async function createConversationRepository(userId: number, title: string): Promise<IConversation> {
  const [row] = await db.insert(conversations).values({ user_id: userId, title }).returning();

  return toConversation(row);
}

export async function getConversationRowRepository(userId: number, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const [row] = await db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.user_id, userId))).limit(1);

  return row ?? null;
}

export async function getConversationRepository(userId: number, id: string): Promise<IConversation | null> {
  const row = await getConversationRowRepository(userId, id);

  return row ? toConversation(row) : null;
}

export async function renameConversationRepository(userId: number, id: string, title: string) {
  const [row] = await db.update(conversations).set({ title, updated_at: new Date() }).where(and(eq(conversations.id, id), eq(conversations.user_id, userId))).returning();

  return row ? toConversation(row) : null;
}

export async function touchConversationRepository(id: string, changes: { tool_groups?: string } = {}) {
  await db.update(conversations).set({ ...changes, updated_at: new Date() }).where(eq(conversations.id, id));
}

export async function deleteConversationRepository(userId: number, id: string): Promise<boolean> {
  const rows = await db.delete(conversations).where(and(eq(conversations.id, id), eq(conversations.user_id, userId))).returning({ id: conversations.id });

  return rows.length > 0;
}
