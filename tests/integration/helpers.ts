import { vi } from 'vitest';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/libs/auth/tokens';

export const BASE_URL = 'http://localhost:3000';

const ADMIN = { id: 1, name: 'Admin', email: 'admin@test.com', is_admin: true };
const MEMBER = { id: 2, name: 'Bia', email: 'bia@test.com', is_admin: false };
const TOKENS: Record<string, typeof ADMIN> = { 'admin-token': ADMIN, 'member-token': MEMBER };

const message = (text: string) => ({ 'pt-br': text, 'es-mx': text, 'en-us': text });

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ success: status < 400, message: message(status < 400 ? 'ok' : `erro ${status}`), data }), {
    status,
    headers: { 'content-type': 'application/json', 'x-request-id': `req-${status}`, ...extra },
  });
}

export type FakeUnit = { id: number; name: string; abbreviation: string };

// API de estoque mínima em memória: autenticação e o CRUD de unidades bastam para exercitar todas as rotas do chat.
export function createFakeStockApi() {
  const units: FakeUnit[] = [{ id: 1, name: 'Quilograma', abbreviation: 'kg' }];
  const requests: string[] = [];
  let nextId = 2;

  async function handle(url: URL, init: RequestInit = {}) {
    const method = init.method ?? 'GET';
    const path = url.pathname.replace(/^\/api/, '');
    const token = String((init.headers as Record<string, string> | undefined)?.Authorization ?? '').replace('Bearer ', '');
    const user = TOKENS[token];
    const body = init.body ? JSON.parse(String(init.body)) : {};

    requests.push(`${method} ${path}`);

    if (path === '/auth/login') {
      if (body.password !== 'secret123') return json(null, 422);

      return json({ user: body.email === MEMBER.email ? MEMBER : ADMIN, access_token: body.email === MEMBER.email ? 'member-token' : 'admin-token', refresh_token: 'refresh', expires_in: 900, refresh_expires_in: 86400 });
    }

    if (!user) return json(null, 401);

    if (path === '/auth/me') return json({ user });

    const match = path.match(/^\/units(?:\/(\d+))?$/);

    if (match) {
      const id = match[1] ? Number(match[1]) : null;
      const unit = id ? units.find(current => current.id === id) : null;

      if (id && !unit) return json(null, 404);
      if (method === 'GET' && unit) return json(unit);

      if (method === 'GET') {
        const page = Number(url.searchParams.get('page') ?? 1);
        const perPage = Number(url.searchParams.get('per_page') ?? 20);
        const search = (url.searchParams.get('search') ?? '').toLowerCase();
        const filtered = units.filter(current => current.name.toLowerCase().includes(search));

        return json({ items: filtered.slice((page - 1) * perPage, page * perPage), meta: { page, per_page: perPage, total: filtered.length, last_page: Math.max(1, Math.ceil(filtered.length / perPage)) } });
      }

      if (method === 'POST') {
        const created = { id: nextId++, name: body.name, abbreviation: body.abbreviation };
        units.push(created);

        return json(created, 201);
      }

      if (method === 'PATCH' && unit) {
        Object.assign(unit, body);

        return json(unit);
      }

      if (method === 'DELETE' && unit) {
        units.splice(units.indexOf(unit), 1);

        return json(null);
      }
    }

    if (path === '/users' && !user.is_admin) return json(null, 403);

    return json({ items: [], meta: { page: 1, per_page: 20, total: 0, last_page: 1 } });
  }

  return { units, requests, handle };
}

type LlmStep = { content?: string; toolCalls?: { name: string; arguments: Record<string, unknown> }[] };

function sse(step: LlmStep) {
  const chunks: unknown[] = [];

  if (step.content) chunks.push({ choices: [{ delta: { content: step.content } }] });

  step.toolCalls?.forEach((call, index) => chunks.push({
    choices: [{ delta: { tool_calls: [{ index, id: `call_${index}_${call.name}`, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.arguments) } }] } }],
  }));

  chunks.push({ choices: [{ delta: {}, finish_reason: step.toolCalls?.length ? 'tool_calls' : 'stop' }] });

  const text = `${chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('')}data: [DONE]\n\n`;

  return new Response(text, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

// Instala o fetch falso: API de estoque + LLM roteirizado (um passo por chamada de /chat/completions).
export function installFakes({ llm = [] as LlmStep[], llmDown = false } = {}) {
  const api = createFakeStockApi();
  const llmRequests: any[] = [];
  const steps = [...llm];

  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);

    if (url.host === 'stock.test') return api.handle(url, init);

    if (url.host === 'llm.test') {
      if (llmDown) throw new TypeError('fetch failed');

      llmRequests.push(JSON.parse(String(init?.body)));

      return sse(steps.shift() ?? { content: 'Pronto.' });
    }

    throw new Error(`fetch inesperado: ${url}`);
  }));

  return { api, llmRequests };
}

export const ADMIN_COOKIE = `${ACCESS_TOKEN_COOKIE}=admin-token; ${REFRESH_TOKEN_COOKIE}=refresh`;
export const MEMBER_COOKIE = `${ACCESS_TOKEN_COOKIE}=member-token; ${REFRESH_TOKEN_COOKIE}=refresh`;

export function apiRequest(pathname: string, { method = 'GET', cookie, body, headers = {} }: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  return new Request(`${BASE_URL}${pathname}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function routeParams<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) };
}

export function readSetCookies(response: Response) {
  const cookies: Record<string, { value: string; raw: string }> = {};

  for (const raw of response.headers.getSetCookie()) {
    const [pair] = raw.split(';');
    const [name, ...value] = pair.split('=');
    cookies[name.trim()] = { value: value.join('='), raw };
  }

  return cookies;
}

export async function readEvents(response: Response) {
  const text = await response.text();

  return text.split('\n').filter(Boolean).map(line => JSON.parse(line));
}
