import 'server-only';

import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { jsonError, MESSAGES } from '@/libs/api';
import { getAuthUserFromAccessToken } from '@/libs/auth/session';
import { isRateLimited, rateLimitResponse, READ_RATE_LIMIT } from '@/libs/rateLimiter';
import { createStockMcpServer } from '@/libs/mcp/server';
import { SUPPORTED_LOCALES, type SupportedLocale } from '@/shared/constants/locale';

// Clientes MCP externos (Inspector, Claude Desktop, outros agentes): Bearer = access token da API de estoque.
async function handle(request: Request) {
  const retryAfter = await isRateLimited(request, { scope: `${request.method} /api/mcp`, ...READ_RATE_LIMIT });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ?? '';
  const user = await getAuthUserFromAccessToken(token || null);

  if (!user) return jsonError(MESSAGES.unauthorized, 401, { 'WWW-Authenticate': 'Bearer' });

  try {
    const header = request.headers.get('x-locale')?.toLowerCase();
    const locale = SUPPORTED_LOCALES.includes(header as SupportedLocale) ? header as SupportedLocale : 'pt-br';
    const server = createStockMcpServer({ token, isAdmin: user.is_admin, locale });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });

    await server.connect(transport);

    return await transport.handleRequest(request);
  } catch (error) {
    console.error('[mcp]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
