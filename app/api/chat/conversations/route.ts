import 'server-only';

import { jsonOk, jsonError, msg, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse, READ_RATE_LIMIT } from '@/libs/rateLimiter';
import { createConversationRepository, listConversationsRepository } from '@/src/resources/conversation/repositories/conversations';

export async function GET(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: 'GET /api/chat/conversations', ...READ_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    return jsonOk(await listConversationsRepository(context.user.id), MESSAGES.operationOk);
  } catch (error) {
    console.error('[chat/conversations:GET]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}

export async function POST(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/chat/conversations' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const body = await request.json().catch(() => ({}));
    const title = typeof body?.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : 'Nova conversa';

    return jsonOk(await createConversationRepository(context.user.id, title), msg('Conversa criada.', 'Conversación creada.', 'Conversation created.'), 201);
  } catch (error) {
    console.error('[chat/conversations:POST]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
