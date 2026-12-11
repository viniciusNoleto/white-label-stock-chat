import 'server-only';

import { jsonOk, jsonError, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse, READ_RATE_LIMIT } from '@/libs/rateLimiter';
import { requestLocale, toolContextFrom } from '@/libs/agent/context';
import { parseToolArgs, toBlockDto } from '@/libs/agent/blocks';
import { callMcpTool, withMcpClient } from '@/libs/agent/mcpCall';
import { findStockTool } from '@/libs/mcp/catalog';
import { getUserBlockRepository, updateBlockRepository } from '@/src/resources/conversation/repositories/blocks';

// Paginação e filtros de uma visualização: repete a tool de leitura sem passar pelo modelo.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/chat/blocks/[id]/query', ...READ_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;
    const block = await getUserBlockRepository(context.user.id, id);
    const tool = block ? findStockTool(block.tool) : undefined;

    if (!block || !tool || block.kind !== 'view') return jsonError(MESSAGES.notFound, 404);

    const body = await request.json().catch(() => ({}));
    const changes = Object.fromEntries(Object.entries(body ?? {}).filter(([key]) => key in tool.input));
    const parsed = parseToolArgs(tool, { ...(block.args as Record<string, any>), ...changes });

    if (!parsed.success) return jsonError(MESSAGES.invalidPayload, 422);

    const outcome = await withMcpClient(toolContextFrom(context, requestLocale(request)), client => callMcpTool(client, tool.name, parsed.data));

    if (!outcome.ok) return jsonError(outcome.error.message, outcome.error.status || 422);

    const updated = await updateBlockRepository(block.id, { args: parsed.data, payload: { ...block.payload, data: outcome.data } });

    return jsonOk(toBlockDto(updated), MESSAGES.operationOk);
  } catch (error) {
    console.error('[chat/blocks/[id]/query:POST]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
