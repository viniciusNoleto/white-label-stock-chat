// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../../..');
const SCANNED_DIRS = ['app', 'libs', 'resources', 'db', 'components', 'utils'];
const SCANNED_FILES = ['proxy.ts'];
const IGNORED_DIRS = new Set(['node_modules', '.next', 'migrations']);

const SERVER_LIBS = 'rateLimiter|queryClient|api|env|auth/\\w+|stock-api/\\w+|mcp/[\\w/]+|agent/\\w+';
const SENSITIVE_IMPORT = new RegExp(`/repositories/|(^|/)db/(client|schema|positions)$|^ioredis$|^drizzle-orm|^pg$|(^|/)libs/(${SERVER_LIBS})$|^\\./(${SERVER_LIBS})$|^\\./client$`);

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) return IGNORED_DIRS.has(entry.name) ? [] : walk(full);

    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

function importSpecifiers(source: string): string[] {
  return [...source.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)]
    .map(match => match[1] ?? match[2]);
}

const hasGuard = (file: string) => /^import 'server-only';$/m.test(fs.readFileSync(file, 'utf8'));

const files = [...SCANNED_DIRS.flatMap(dir => walk(path.join(root, dir))), ...SCANNED_FILES.map(file => path.join(root, file))];

describe('server-only', () => {
  it('protege todo arquivo que acessa repositories, banco ou libs de servidor', () => {
    const offenders = files
      .filter(file => importSpecifiers(fs.readFileSync(file, 'utf8')).some(specifier => SENSITIVE_IMPORT.test(specifier)) && !hasGuard(file))
      .map(file => path.relative(root, file));

    expect(offenders).toEqual([]);
  });

  it('protege os próprios repositories, o schema, as rotas de API, as pages server side e os clientes do banco', () => {
    const repositories = files.filter(file => file.includes(`${path.sep}repositories${path.sep}`));
    const schema = files.filter(file => file.includes(`${path.sep}db${path.sep}schema${path.sep}`));
    const routes = files.filter(file => file.endsWith(`${path.sep}route.ts`));
    const pages = files.filter(file => /(page|layout)\.tsx$/.test(file));
    const guarded = [...repositories, ...schema, ...routes, ...pages, path.join(root, 'db/client.ts'), path.join(root, 'proxy.ts')];

    expect(repositories.length).toBeGreaterThan(0);
    expect(guarded.filter(file => !hasGuard(file)).map(file => path.relative(root, file))).toEqual([]);
  });

  it('nenhum componente client importa algo do servidor', () => {
    const offenders = files
      .filter(file => /^'use client';$/m.test(fs.readFileSync(file, 'utf8')) && hasGuard(file))
      .map(file => path.relative(root, file));

    expect(offenders).toEqual([]);
  });
});
