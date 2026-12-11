import 'server-only';

import { stockApiRequest } from '@/libs/stock-api/client';

export function registerStockApiRepository(body: { name: string; email: string; password: string }) {
  return stockApiRequest<null>({ method: 'POST', path: '/auth/register', body });
}
