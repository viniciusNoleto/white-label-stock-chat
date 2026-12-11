import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { loadEnv } from 'vite';

const rootDir = import.meta.dirname;

// O .env vale como padrão; variáveis já exportadas (ex.: POSTGRES_DB=..._test do Makefile) têm prioridade.
for (const [key, value] of Object.entries(loadEnv('', rootDir, ''))) process.env[key] ??= value;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/coverage-api/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
  resolve: {
    alias: [
      { find: 'server-only', replacement: path.resolve(rootDir, 'tests/integration/server-only-stub.ts') },
      { find: '@/src', replacement: path.resolve(rootDir, '.') },
      { find: '@', replacement: path.resolve(rootDir, '.') },
    ],
  },
});
