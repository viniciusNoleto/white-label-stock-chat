import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { loadEnv } from 'vite';

const rootDir = import.meta.dirname;

// O .env vale como padrão; variáveis já exportadas (ex.: POSTGRES_DB=..._test do Makefile) têm prioridade.
for (const [key, value] of Object.entries(loadEnv('', rootDir, ''))) process.env[key] ??= value;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['./tests/integration/global-setup.ts'],
    setupFiles: ['./tests/integration/setup.ts'],
    // Banco compartilhado: em paralelo um arquivo truncaria as tabelas do outro.
    fileParallelism: false,
    env: {
      STOCK_API_URL: 'http://stock.test/api',
      LLM_BASE_URL: 'http://llm.test/v1',
      LLM_MODEL: 'fake-model',
      LLM_NO_THINK: 'true',
      LLM_MAX_STEPS: '4',
      BUSINESS_TIMEZONE: 'America/Sao_Paulo',
    },
    testTimeout: 20_000,
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage/integration',
      include: ['libs/**', 'app/api/**', 'proxy.ts'],
    },
  },
  resolve: {
    alias: [
      { find: 'server-only', replacement: path.resolve(rootDir, 'tests/integration/server-only-stub.ts') },
      { find: '@/src', replacement: path.resolve(rootDir, '.') },
      { find: '@', replacement: path.resolve(rootDir, '.') },
    ],
  },
});
