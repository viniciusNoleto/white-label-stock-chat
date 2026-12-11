import { afterAll, afterEach, beforeEach, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { db, closeDb } from '@/db/client';
import { clearInMemoryRateLimits } from '@/libs/rateLimiter';

beforeEach(async () => {
  await db.execute(sql`TRUNCATE TABLE blocks, messages, conversations RESTART IDENTITY CASCADE`);

  clearInMemoryRateLimits();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await closeDb();
});
