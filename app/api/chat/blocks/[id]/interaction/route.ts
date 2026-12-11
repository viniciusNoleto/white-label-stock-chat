import 'server-only';

import { jsonOk, jsonError, MESSAGES } from '@/libs/api';
import { requireApiUser } from '@/libs/auth/session';
import { setAuthCookies } from '@/libs/auth/cookies';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { requestLocale, toolContextFrom } from '@/libs/agent/context';
import { toBlockDto } from '@/libs/agent/blocks';
import { submitInteraction, type InteractionAction } from '@/libs/agent/interactions';
import { getUserBlockRepository } from '@/src/resources/conversation/repositories/blocks';
import type { IStockApiSession } from '@/src/resources/auth/models/StockApiSession';

const ACTIONS: InteractionAction[] = ['confirm', 'submit', 'cancel', 'edit', 'choose'];

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/chat/blocks/[id]/interaction' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { context, response } = await requireApiUser(request);
  if (response) return response;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const action = body?.action as InteractionAction;
    const values = body?.values && typeof body.values === 'object' ? body.values : {};

    if (!ACTIONS.includes(action)) return jsonError(MESSAGES.invalidPayload, 422);

    const block = await getUserBlockRepository(context.user.id, id);

    if (!block) return jsonError(MESSAGES.notFound, 404);

    const result = await submitInteraction(toolContextFrom(context, requestLocale(request)), block, action, values);

    if (!result.ok) {
      const failed = jsonError(result.error.message, result.status);

      if (!result.block) return failed;

      return Response.json({ success: false, message: result.error.message, data: toBlockDto(result.block) }, { status: result.status });
    }

    const ok = jsonOk(toBlockDto(result.block), MESSAGES.operationOk);

    // Trocar a própria senha encerra as sessões na API: o par novo vai direto para os cookies.
    if (result.session?.access_token) setAuthCookies(request, ok, result.session as IStockApiSession);

    return ok;
  } catch (error) {
    console.error('[chat/blocks/[id]/interaction:POST]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
