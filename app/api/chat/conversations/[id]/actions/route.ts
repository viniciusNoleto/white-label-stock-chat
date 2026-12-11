import 'server-only';

import { jsonOk, jsonError, msg, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { requestLocale, toolContextFrom } from '@/libs/agent/context';
import { createErrorBlock, createViewBlock, knownArgs, parseToolArgs, proposeWrite, toBlockDto, validationMessage } from '@/libs/agent/blocks';
import { callMcpTool, withMcpClient } from '@/libs/agent/mcpCall';
import { findStockTool } from '@/libs/mcp/catalog';
import { getConversationRowRepository, touchConversationRepository } from '@/src/resources/conversation/repositories/conversations';
import { updateBlockRepository, type StoredBlock } from '@/src/resources/conversation/repositories/blocks';

// Ação da interface abre num modal: o bloco existe (a interação grava por ele), mas fica fora da linha do tempo.
function asModal(block: StoredBlock) {
  return updateBlockRepository(block.id, { payload: { ...(block.payload as Record<string, unknown>), surface: 'modal' } });
}

// Ações da interface (botões de linha, atalhos): abrem o bloco da tool direto, sem passar pelo modelo.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/chat/conversations/[id]/actions' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;
    const conversation = await getConversationRowRepository(context.user.id, id);

    if (!conversation) return jsonError(MESSAGES.notFound, 404);

    const body = await request.json().catch(() => null);
    const tool = typeof body?.tool === 'string' ? findStockTool(body.tool) : undefined;
    const rawArgs = body?.args && typeof body.args === 'object' ? body.args : {};

    if (!tool) return jsonError(MESSAGES.invalidPayload, 422);
    if (tool.admin && !context.user.is_admin) return jsonError(MESSAGES.forbidden, 403);

    const ctx = toolContextFrom(context, requestLocale(request));
    const args = knownArgs(tool, rawArgs);

    if (tool.interaction !== 'auto') {
      const block = await proposeWrite(ctx, id, tool, args, { locked: Object.keys(args).filter(key => key !== 'id') });

      if (!block) {
        const reason = validationMessage(parseToolArgs(tool, args).error!);

        return jsonError(msg(reason, reason, reason), 422);
      }

      await touchConversationRepository(id);

      return jsonOk(toBlockDto(await asModal(block)), MESSAGES.operationOk, 201);
    }

    const parsed = parseToolArgs(tool, args);

    if (!parsed.success) return jsonError(MESSAGES.invalidPayload, 422);

    const outcome = await withMcpClient(ctx, client => callMcpTool(client, tool.name, parsed.data));
    const block = outcome.ok ? await createViewBlock(id, tool, parsed.data, outcome.data) : await createErrorBlock(id, tool.name, parsed.data, outcome.error);

    await touchConversationRepository(id);

    return jsonOk(toBlockDto(await asModal(block)), MESSAGES.operationOk, 201);
  } catch (error) {
    console.error('[chat/conversations/[id]/actions:POST]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
