import 'server-only';

import { jsonOk, jsonError, msg, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse, READ_RATE_LIMIT } from '@/libs/rateLimiter';
import { buildTimeline } from '@/libs/agent/timeline';
import { deleteConversationRepository, getConversationRepository, renameConversationRepository } from '@/src/resources/conversation/repositories/conversations';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'GET /api/chat/conversations/[id]', ...READ_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;
    const conversation = await getConversationRepository(context.user.id, id);

    if (!conversation) return jsonError(MESSAGES.notFound, 404);

    return jsonOk({ conversation, timeline: await buildTimeline(conversation.id) }, MESSAGES.operationOk);
  } catch (error) {
    console.error('[chat/conversations/[id]:GET]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'PATCH /api/chat/conversations/[id]' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 200) : '';

    if (!title) return jsonError(MESSAGES.invalidPayload, 422);

    const conversation = await renameConversationRepository(context.user.id, id, title);

    if (!conversation) return jsonError(MESSAGES.notFound, 404);

    return jsonOk(conversation, msg('Conversa renomeada.', 'Conversación renombrada.', 'Conversation renamed.'));
  } catch (error) {
    console.error('[chat/conversations/[id]:PATCH]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'DELETE /api/chat/conversations/[id]' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;

    if (!await deleteConversationRepository(context.user.id, id)) return jsonError(MESSAGES.notFound, 404);

    return jsonOk(null, msg('Conversa excluída.', 'Conversación eliminada.', 'Conversation deleted.'));
  } catch (error) {
    console.error('[chat/conversations/[id]:DELETE]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
