import 'server-only';

import { pgTable, uuid, varchar, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { conversations } from './conversations';
import { timelinePosition } from './timeline';

export type BlockKind = 'view' | 'form' | 'confirm' | 'choice' | 'error';

export type BlockStatus = 'done' | 'pending' | 'cancelled' | 'failed';

export const blocks = pgTable('blocks', {
  id: uuid('id').primaryKey().defaultRandom(),
  seq: timelinePosition(),
  conversation_id: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 16 }).$type<BlockKind>().notNull(),
  tool: varchar('tool', { length: 64 }).notNull(),
  status: varchar('status', { length: 16 }).$type<BlockStatus>().notNull(),
  args: jsonb('args').$type<Record<string, unknown>>().notNull().default({}),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
  created_at: timestamp('created_at', { precision: 3 }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { precision: 3 }).notNull().defaultNow(),
}, table => [
  index('blocks_conversation_id_idx').on(table.conversation_id, table.seq),
]);
