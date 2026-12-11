import 'server-only';

import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { blocks, conversations, type BlockKind, type BlockStatus } from '@/db/schema';

export type StoredBlock = typeof blocks.$inferSelect;

export async function insertBlockRepository(values: { conversation_id: string; kind: BlockKind; tool: string; status: BlockStatus; args?: Record<string, unknown>; payload?: Record<string, unknown> }): Promise<StoredBlock> {
  const [row] = await db.insert(blocks).values(values).returning();

  return row;
}

export async function listBlocksRepository(conversationId: string): Promise<StoredBlock[]> {
  return db.select().from(blocks).where(eq(blocks.conversation_id, conversationId)).orderBy(asc(blocks.seq));
}

export async function getUserBlockRepository(userId: number, blockId: string): Promise<StoredBlock | null> {
  if (!/^[0-9a-f-]{36}$/i.test(blockId)) return null;

  const [row] = await db
    .select({ block: blocks })
    .from(blocks)
    .innerJoin(conversations, eq(conversations.id, blocks.conversation_id))
    .where(and(eq(blocks.id, blockId), eq(conversations.user_id, userId)))
    .limit(1);

  return row?.block ?? null;
}

export async function updateBlockRepository(id: string, changes: { status?: BlockStatus; args?: Record<string, unknown>; payload?: Record<string, unknown> }): Promise<StoredBlock> {
  const [row] = await db.update(blocks).set({ ...changes, updated_at: new Date() }).where(eq(blocks.id, id)).returning();

  return row;
}

// Só um envio vence: duas abas confirmando o mesmo bloco não executam a ação duas vezes.
export async function claimPendingBlockRepository(id: string): Promise<boolean> {
  const rows = await db.update(blocks).set({ status: 'done', updated_at: new Date() }).where(and(eq(blocks.id, id), eq(blocks.status, 'pending'))).returning({ id: blocks.id });

  return rows.length > 0;
}
