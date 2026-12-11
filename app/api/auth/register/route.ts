import 'server-only';

import { jsonOk, jsonError, MESSAGES } from '@/libs/api';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { registerStockApiRepository } from '@/src/resources/auth/repositories/registerStockApi';

export async function POST(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/auth/register', limit: 10, duration: 60 });
  if (retryAfter) return rateLimitResponse(retryAfter);

  try {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!name || !email || !password) return jsonError(MESSAGES.invalidPayload, 422);

    const result = await registerStockApiRepository({ name, email, password });

    if (!result.ok) return jsonError(result.message ?? MESSAGES.serverError, result.status);

    return jsonOk(null, result.message ?? MESSAGES.operationOk, 201);
  } catch (error) {
    console.error('[auth/register]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
