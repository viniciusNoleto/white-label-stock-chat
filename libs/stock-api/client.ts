import 'server-only';

import { readStockApiEnv } from '@/libs/env';
import type { ApiMessage } from '@/shared/types/api';

export type StockApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type StockApiQuery = Record<string, string | number | boolean | null | undefined>;

export type StockApiRequest = {
  method?: StockApiMethod;
  path: string;
  token?: string | null;
  query?: StockApiQuery;
  body?: unknown;
  signal?: AbortSignal;
};

export type StockApiResult<T> = {
  ok: boolean;
  status: number;
  message: ApiMessage | null;
  data: T;
  requestId: string | null;
  retryAfter: number | null;
};

export const STOCK_API_UNAVAILABLE: ApiMessage = {
  'pt-br': 'A API de estoque está indisponível no momento. Tente novamente em instantes.',
  'es-mx': 'La API de inventario no está disponible en este momento. Inténtalo de nuevo en unos instantes.',
  'en-us': 'The stock API is unavailable right now. Please try again in a moment.',
};

export function buildStockApiUrl(path: string, query?: StockApiQuery): string {
  const url = new URL(`${readStockApiEnv().baseUrl}${path}`);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;

    url.searchParams.set(key, String(value));
  }

  return url.toString();
}

export async function stockApiRequest<T = unknown>({ method = 'GET', path, token, query, body, signal }: StockApiRequest): Promise<StockApiResult<T>> {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;

  try {
    response = await fetch(buildStockApiUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      cache: 'no-store',
    });
  } catch (error) {
    console.error(`[stock-api:${method} ${path}]`, error);

    return { ok: false, status: 503, message: STOCK_API_UNAVAILABLE, data: null as T, requestId: null, retryAfter: null };
  }

  const requestId = response.headers.get('x-request-id');
  const retryAfterHeader = Number(response.headers.get('retry-after'));
  const retryAfter = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : null;
  const payload = await response.json().catch(() => null);

  if (!payload || typeof payload !== 'object') {
    return { ok: false, status: response.ok ? 502 : response.status, message: STOCK_API_UNAVAILABLE, data: null as T, requestId, retryAfter };
  }

  return {
    ok: response.ok && payload.success !== false,
    status: response.status,
    message: payload.message ?? null,
    data: (payload.data ?? null) as T,
    requestId,
    retryAfter,
  };
}
