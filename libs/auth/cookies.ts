import 'server-only';

import type { NextResponse } from 'next/server';
import { ACCESS_TOKEN_COOKIE, COOKIE_EARLY_EXPIRY_S, REFRESH_TOKEN_COOKIE } from './tokens';
import type { IStockApiSession } from '@/src/resources/auth/models/StockApiSession';

function isSecureRequest(request: Request): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) return forwardedProto.split(',')[0].trim() === 'https';
  return new URL(request.url).protocol === 'https:';
}

function baseCookieOptions(request: Request) {
  return {
    path: '/',
    httpOnly: true,
    // Lax é a proteção CSRF das rotas de API: o browser não envia o cookie em escritas vindas de outro site.
    sameSite: 'lax' as const,
    // Pelo X-Forwarded-Proto do proxy, não por NODE_ENV: em HTTP puro um cookie `secure` nunca seria gravado.
    secure: isSecureRequest(request),
  };
}

export function setAuthCookies(request: Request, response: NextResponse, session: Pick<IStockApiSession, 'access_token' | 'refresh_token' | 'expires_in' | 'refresh_expires_in'>) {
  const options = baseCookieOptions(request);

  response.cookies.set(ACCESS_TOKEN_COOKIE, session.access_token, { ...options, maxAge: Math.max(1, session.expires_in - COOKIE_EARLY_EXPIRY_S) });
  response.cookies.set(REFRESH_TOKEN_COOKIE, session.refresh_token, { ...options, maxAge: Math.max(1, session.refresh_expires_in) });
}

export function clearAuthCookies(request: Request, response: NextResponse) {
  const options = baseCookieOptions(request);

  response.cookies.set(ACCESS_TOKEN_COOKIE, '', { ...options, maxAge: 0 });
  response.cookies.set(REFRESH_TOKEN_COOKIE, '', { ...options, maxAge: 0 });
}

export function getRequestCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;

  for (const part of header.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex === -1) continue;

    if (part.slice(0, separatorIndex).trim() === name) {
      const value = part.slice(separatorIndex + 1).trim();

      try {
        return decodeURIComponent(value) || null;
      } catch {
        return value || null;
      }
    }
  }

  return null;
}
