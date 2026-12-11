import 'server-only';

import { pgTable, serial, uuid, varchar, text, jsonb, boolean, timestamp, index } from 'drizzle-orm/pg-core';
import { conversations } from './conversations';
import { timelinePosition } from './timeline';

export type MessageRole = 'user' | 'assistant' | 'tool' | 'note';

export type StoredToolCall = { id: string; name: string; arguments: string };

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  seq: timelinePosition(),
  conversation_id: uuid('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 16 }).$type<MessageRole>().notNull(),
  content: text('content').notNull().default(''),
  tool_calls: jsonb('tool_calls').$type<StoredToolCall[]>(),
  tool_call_id: varchar('tool_call_id', { length: 100 }),
  visible: boolean('visible').notNull().default(true),
  created_at: timestamp('created_at', { precision: 3 }).notNull().defaultNow(),
}, table => [
  index('messages_conversation_id_idx').on(table.conversation_id, table.seq),
]);
