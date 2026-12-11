import 'server-only';

import { stockApiRequest } from '@/libs/stock-api/client';
import type { IStockApiSession } from '../models/StockApiSession';

export type RefreshStockApiSessionResult =
  | { ok: true; session: IStockApiSession }
  | { ok: false; reason: 'invalid' | 'concurrent' | 'unavailable' };

export async function refreshStockApiSessionRepository(refreshToken: string): Promise<RefreshStockApiSessionResult> {
  const result = await stockApiRequest<IStockApiSession>({ method: 'POST', path: '/auth/token/refresh', body: { refresh_token: refreshToken } });

  if (result.ok && result.data?.access_token) return { ok: true, session: result.data };

  if (result.status === 409) return { ok: false, reason: 'concurrent' };

  if (result.status === 401 || result.status === 422) return { ok: false, reason: 'invalid' };

  return { ok: false, reason: 'unavailable' };
}
