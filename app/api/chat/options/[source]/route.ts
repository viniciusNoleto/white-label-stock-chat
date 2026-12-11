import 'server-only';

import { jsonOk, jsonError, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse, READ_RATE_LIMIT } from '@/libs/rateLimiter';
import { requestLocale, toolContextFrom } from '@/libs/agent/context';
import { callStockApi } from '@/libs/mcp/call';
import type { OptionSource } from '@/shared/chat/forms';
import { OPTION_SOURCES } from '@/libs/agent/optionSources';

export async function GET(request: Request, { params }: { params: Promise<{ source: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'GET /api/chat/options/[source]', ...READ_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { source } = await params;
    const config = OPTION_SOURCES[source as OptionSource];

    if (!config) return jsonError(MESSAGES.notFound, 404);
    if (config.admin && !context.user.is_admin) return jsonError(MESSAGES.forbidden, 403);

    const url = new URL(request.url);
    const ctx = toolContextFrom(context, requestLocale(request));
    const search = url.searchParams.get('search') ?? '';
    const ids = (url.searchParams.get('ids') ?? '').split(',').map(Number).filter(id => Number.isInteger(id) && id > 0).slice(0, 50);

    const list = await callStockApi<any>(ctx, { path: config.path, query: { search, per_page: 30, ...(config.query?.(url) ?? {}) } });

    if (!list.ok) return jsonError(list.error.message, list.error.status);

    const records: any[] = [...(list.data.items ?? [])];
    const missing = config.showable ? ids.filter(id => !records.some(record => record.id === id)) : [];

    // Valores já escolhidos (formulário pré-preenchido) precisam do rótulo mesmo fora da primeira página.
    const extra = await Promise.all(missing.map(id => callStockApi<any>(ctx, { path: `${config.path}/${id}` })));
    extra.forEach(result => result.ok && records.push(result.data));

    return jsonOk(records.map(record => ({ value: String(record.id), label: config.label(record), record })), MESSAGES.operationOk);
  } catch (error) {
    console.error('[chat/options/[source]:GET]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
