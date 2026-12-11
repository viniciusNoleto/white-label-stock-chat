import path from 'node:path';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

export function assertDisposableDatabase() {
  const database = process.env.POSTGRES_DB ?? '';

  if (!/test/i.test(database)) {
    throw new Error(
      `Os testes de integração truncam as tabelas e só rodam num banco cujo nome contenha "test" (POSTGRES_DB atual: "${database || '<vazio>'}").`,
    );
  }
}

export default async function globalSetup() {
  assertDisposableDatabase();

  const pool = new Pool({
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT),
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB,
  });

  try {
    await migrate(drizzle(pool), { migrationsFolder: path.resolve(import.meta.dirname, '../../db/migrations') });
  } finally {
    await pool.end();
  }
}
