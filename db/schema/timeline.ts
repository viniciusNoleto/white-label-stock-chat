import 'server-only';

import { sql } from 'drizzle-orm';
import { bigint, pgSequence } from 'drizzle-orm/pg-core';

// Mensagens e blocos dividem a mesma sequência: a conversa é exibida na ordem em que foi gravada.
export const timelineSeq = pgSequence('timeline_seq');

export const timelinePosition = () => bigint('seq', { mode: 'number' }).notNull().default(sql`nextval('timeline_seq')`);
