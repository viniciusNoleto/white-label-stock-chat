import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/libs/auth/tokens';
import { clearAuthCookies, setAuthCookies } from '@/libs/auth/cookies';
import { refreshSessionOnce } from '@/libs/auth/session';

// Na API quem renova é o `appClient` (401 → refresh → repete).
const SKIPPED_PREFIXES = ['/_next', '/api/', '/favicon', '/site.webmanifest', '/manifest', '/apple-touch-icon', '/android-chrome', '/icon'];

// Server Components não gravam cookie: a página precisa chegar com o par já renovado.
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (SKIPPED_PREFIXES.some(prefix => pathname.startsWith(prefix))) return NextResponse.next();

  const hasAccessToken = !!request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value ?? null;

  if (hasAccessToken || !refreshToken) return NextResponse.next();

  const rotated = await refreshSessionOnce(refreshToken);

  if (!rotated.ok) {
    if (rotated.reason !== 'invalid') return NextResponse.next();

    const response = NextResponse.next();
    clearAuthCookies(request, response);
    return response;
  }

  // Set-Cookie só vale para as próximas requisições; a atual recebe os cookies novos pelo header.
  request.cookies.set(ACCESS_TOKEN_COOKIE, rotated.session.access_token);
  request.cookies.set(REFRESH_TOKEN_COOKIE, rotated.session.refresh_token);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('cookie', request.cookies.toString());

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  setAuthCookies(request, response, rotated.session);

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|svg|ico|webmanifest)$).*)'],
};
