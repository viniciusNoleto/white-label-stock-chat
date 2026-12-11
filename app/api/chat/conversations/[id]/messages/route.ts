import 'server-only';

import { jsonError, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { CHAT_RATE_LIMIT, isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { requestLocale, toolContextFrom } from '@/libs/agent/context';
import { runAgentTurnSafely, type TurnEvent } from '@/libs/agent/turn';
import { getConversationRowRepository, renameConversationRepository } from '@/src/resources/conversation/repositories/conversations';
import type { ToolGroup } from '@/libs/mcp/types';

const MAX_MESSAGE_LENGTH = 4000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { context, response } = await requireApiUser(request);
  if (response) return response;

  const retryAfter = await isRateLimited(request, { scope: 'POST /api/chat/conversations/[id]/messages', identifier: String(context.user.id), ...CHAT_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  try {
    const { id } = await params;
    const conversation = await getConversationRowRepository(context.user.id, id);

    if (!conversation) return jsonError(MESSAGES.notFound, 404);

    const body = await request.json().catch(() => null);
    const text = typeof body?.content === 'string' ? body.content.trim() : '';

    if (!text || text.length > MAX_MESSAGE_LENGTH) return jsonError(MESSAGES.invalidPayload, 422);

    if (conversation.title === 'Nova conversa') await renameConversationRepository(context.user.id, id, text.slice(0, 60));

    const ctx = toolContextFrom(context, requestLocale(request));
    const previousGroups = conversation.tool_groups ? conversation.tool_groups.split(',') as ToolGroup[] : [];
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emit = (event: TurnEvent) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          } catch {
            return;
          }
        };

        await runAgentTurnSafely({ ctx, user: context.user, conversationId: id, previousGroups, text, emit, signal: request.signal });

        try {
          controller.close();
        } catch {
          return;
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    console.error('[chat/conversations/[id]/messages:POST]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
