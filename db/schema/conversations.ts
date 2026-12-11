import 'server-only';

import { pgTable, uuid, integer, varchar, timestamp, index } from 'drizzle-orm/pg-core';

export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: integer('user_id').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  tool_groups: varchar('tool_groups', { length: 200 }).notNull().default(''),
  created_at: timestamp('created_at', { precision: 3 }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { precision: 3 }).notNull().defaultNow(),
}, table => [
  index('conversations_user_id_updated_at_idx').on(table.user_id, table.updated_at),
]);
