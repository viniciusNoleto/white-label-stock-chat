import 'server-only';

import { clearAuthCookies, getRequestCookie, setAuthCookies } from '@/libs/auth/cookies';
import { refreshSessionOnce } from '@/libs/auth/session';
import { REFRESH_TOKEN_COOKIE } from '@/libs/auth/tokens';
import { jsonOk, jsonError, msg, MESSAGES } from '@/libs/api';
import { isRateLimited, rateLimitResponse } from '@/libs/rateLimiter';
import { STOCK_API_UNAVAILABLE } from '@/libs/stock-api/client';

const CONCURRENT_REFRESH = msg(
  'A sessão acabou de ser renovada por outra requisição. Tente novamente.',
  'La sesión acaba de ser renovada por otra solicitud. Inténtalo de nuevo.',
  'The session was just renewed by another request. Please retry.',
);

// 409: outra aba rotacionou este token há instantes. Os cookies não são limpos: o browser recebe o
// par novo pela outra resposta e o client só repete a chamada.
export async function POST(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: 'POST /api/auth/token/refresh' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const unauthorized = () => {
    const response = jsonError(MESSAGES.unauthorized, 401);
    clearAuthCookies(request, response);
    return response;
  };

  try {
    const refreshToken = getRequestCookie(request, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) return unauthorized();

    const rotated = await refreshSessionOnce(refreshToken);

    if (!rotated.ok) {
      if (rotated.reason === 'concurrent') return jsonError(CONCURRENT_REFRESH, 409);
      if (rotated.reason === 'unavailable') return jsonError(STOCK_API_UNAVAILABLE, 503);
      return unauthorized();
    }

    const response = jsonOk({ user: rotated.session.user }, MESSAGES.operationOk);
    setAuthCookies(request, response, rotated.session);

    return response;
  } catch (error) {
    console.error('[auth/token/refresh]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
