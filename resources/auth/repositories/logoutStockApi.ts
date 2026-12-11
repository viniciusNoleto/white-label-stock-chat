import 'server-only';

import { stockApiRequest } from '@/libs/stock-api/client';

export function logoutStockApiRepository({ accessToken, refreshToken }: { accessToken: string | null; refreshToken: string | null }) {
  return stockApiRequest<null>({
    method: 'POST',
    path: '/auth/logout',
    token: accessToken,
    body: refreshToken ? { refresh_token: refreshToken } : {},
  });
}
