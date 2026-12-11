import 'server-only';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { readDatabaseEnv } from '@/libs/env';

// O `next build` avalia as rotas sem banco nem .env; o Pool só conecta na primeira query.
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

type Database = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as typeof globalThis & { __wlscPool?: Pool; __wlscDb?: Database };

const pool = globalForDb.__wlscPool ??= new Pool(isBuildPhase ? {} : readDatabaseEnv());

export const db: Database = globalForDb.__wlscDb ??= drizzle(pool, { schema });

export function closeDb() {
  return pool.end();
}
