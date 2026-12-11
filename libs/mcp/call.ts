import 'server-only';

import { msg } from '@/libs/api';
import { stockApiRequest, type StockApiRequest } from '@/libs/stock-api/client';
import type { ToolContext, ToolError, ToolErrorCode, ToolOutcome } from './types';

// 409 da API: "em uso" (registro referenciado) ou concorrência que sobreviveu aos retries.
const CONCURRENCY_HINTS = ['tente novamente', 'try again', 'inténtalo de nuevo'];

function errorCode(status: number, text: string): ToolErrorCode {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return CONCURRENCY_HINTS.some(hint => text.toLowerCase().includes(hint)) ? 'conflict' : 'in_use';
  if (status === 422 || status === 400) return 'business_rule';
  return 'unavailable';
}

export async function callStockApi<T = any>(ctx: ToolContext, request: Omit<StockApiRequest, 'token'>): Promise<{ ok: true; data: T; requestId: string | null } | { ok: false; error: ToolError }> {
  const result = await stockApiRequest<T>({ ...request, token: ctx.token });

  if (result.ok) return { ok: true, data: result.data, requestId: result.requestId };

  const message = result.message ?? msg('Falha na API de estoque.', 'Falla en la API de inventario.', 'Stock API failure.');

  return {
    ok: false,
    error: {
      code: errorCode(result.status, message['en-us'] ?? ''),
      status: result.status,
      message,
      requestId: result.requestId,
      retryAfter: result.retryAfter,
    },
  };
}

export async function runStockApi<T = any>(
  ctx: ToolContext,
  request: Omit<StockApiRequest, 'token'>,
  summarize: (data: T) => string,
  shape: (data: T) => Record<string, any> = data => (data ?? {}) as Record<string, any>,
): Promise<ToolOutcome> {
  const result = await callStockApi<T>(ctx, request);

  if (!result.ok) return result;

  return { ok: true, data: shape(result.data), summary: summarize(result.data), requestId: result.requestId };
}

export function errorText(error: ToolError, locale: keyof ToolError['message']) {
  return `[erro ${error.code}] ${error.message[locale] ?? error.message['pt-br']}`;
}
