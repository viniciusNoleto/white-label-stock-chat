import 'server-only';

import { stockApiRequest } from '@/libs/stock-api/client';
import type { IAuthUser } from '../models/AuthUser';

export async function getStockApiMeRepository(accessToken: string): Promise<IAuthUser | null> {
  const result = await stockApiRequest<{ user: IAuthUser }>({ path: '/auth/me', token: accessToken });

  return result.ok ? result.data.user : null;
}
