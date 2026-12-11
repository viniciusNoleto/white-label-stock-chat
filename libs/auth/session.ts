import 'server-only';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { jsonError, MESSAGES } from '@/libs/api';
import { getRequestCookie } from '@/libs/auth/cookies';
import { ACCESS_TOKEN_COOKIE, SESSION_SHARE_WINDOW_MS } from '@/libs/auth/tokens';
import { getStockApiMeRepository } from '@/src/resources/auth/repositories/getStockApiMe';
import { refreshStockApiSessionRepository, type RefreshStockApiSessionResult } from '@/src/resources/auth/repositories/refreshStockApiSession';
import type { IAuthUser } from '@/src/resources/auth/models/AuthUser';

export type ApiUserContext = { user: IAuthUser; accessToken: string };

export async function getAuthUserFromAccessToken(accessToken: string | null): Promise<IAuthUser | null> {
  if (!accessToken) return null;

  return getStockApiMeRepository(accessToken);
}

export const getSessionFromCookie = cache(async (): Promise<IAuthUser | null> => {
  const cookieStore = await cookies();

  return getAuthUserFromAccessToken(cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null);
});

export async function verifySession(): Promise<IAuthUser> {
  const session = await getSessionFromCookie();
  if (!session) redirect('/auth/login');
  return session;
}

export async function requireApiUser(request: Request): Promise<{ context: ApiUserContext; response: null } | { context: null; response: Response }> {
  const accessToken = getRequestCookie(request, ACCESS_TOKEN_COOKIE);
  const user = await getAuthUserFromAccessToken(accessToken);

  if (!user || !accessToken) return { context: null, response: jsonError(MESSAGES.unauthorized, 401) };

  return { context: { user, accessToken }, response: null };
}

const globalForSession = globalThis as typeof globalThis & { __wlscRefreshes?: Map<string, Promise<RefreshStockApiSessionResult>> };

const refreshes = globalForSession.__wlscRefreshes ??= new Map();

// Requisições simultâneas com o mesmo refresh (várias abas) compartilham a mesma rotação e o mesmo par novo.
// Sem isso a segunda apresentaria um token já trocado e a API revogaria a família inteira como reuso.
export function refreshSessionOnce(refreshToken: string): Promise<RefreshStockApiSessionResult> {
  const pending = refreshes.get(refreshToken);
  if (pending) return pending;

  const promise = refreshStockApiSessionRepository(refreshToken);

  refreshes.set(refreshToken, promise);

  promise
    .catch(() => null)
    .finally(() => setTimeout(() => refreshes.delete(refreshToken), SESSION_SHARE_WINDOW_MS).unref?.());

  return promise;
}
