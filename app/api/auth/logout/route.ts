import 'server-only';

import { clearAuthCookies, getRequestCookie } from '@/libs/auth/cookies';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/libs/auth/tokens';
import { jsonOk, jsonError, msg, MESSAGES } from '@/libs/api';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { logoutStockApiRepository } from '@/src/resources/auth/repositories/logoutStockApi';

export async function POST(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/auth/logout' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  try {
    await logoutStockApiRepository({
      accessToken: getRequestCookie(request, ACCESS_TOKEN_COOKIE),
      refreshToken: getRequestCookie(request, REFRESH_TOKEN_COOKIE),
    });

    const response = jsonOk(null, msg('Sessão encerrada.', 'Sesión cerrada.', 'Signed out.'));

    clearAuthCookies(request, response);

    return response;
  } catch (error) {
    console.error('[auth/logout]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
