import 'server-only';

import { setAuthCookies } from '@/libs/auth/cookies';
import { jsonOk, jsonError, MESSAGES } from '@/libs/api';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { loginStockApiRepository } from '@/src/resources/auth/repositories/loginStockApi';

const LOGIN_LIMIT = { scope: 'POST /api/auth/login', limit: 20, duration: 60 };

export async function POST(request: Request) {
  const retryAfter = await isRateLimited(request, LOGIN_LIMIT);
  if (retryAfter) return rateLimitResponse(retryAfter);

  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) return jsonError(MESSAGES.invalidPayload, 422);

    const result = await loginStockApiRepository({ email, password });

    if (!result.ok) {
      return jsonError(result.message ?? MESSAGES.serverError, result.status, result.retryAfter ? { 'Retry-After': String(result.retryAfter) } : undefined);
    }

    const response = jsonOk({ user: result.data.user }, result.message ?? MESSAGES.operationOk);

    setAuthCookies(request, response, result.data);

    return response;
  } catch (error) {
    console.error('[auth/login]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
