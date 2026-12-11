import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const rootDir = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/unit/setup.ts'],
    globals: true,
    env: { STOCK_API_URL: 'http://stock.test/api', BUSINESS_TIMEZONE: 'America/Sao_Paulo' },
    css: false,
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['components/**', 'resources/**', 'utils/**', 'app/**/_components/**', 'libs/mcp/**', 'libs/agent/**', 'shared/**'],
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
