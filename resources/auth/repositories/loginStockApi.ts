import 'server-only';

import { stockApiRequest } from '@/libs/stock-api/client';
import type { IStockApiSession } from '../models/StockApiSession';

export function loginStockApiRepository(body: { email: string; password: string }) {
  return stockApiRequest<IStockApiSession>({ method: 'POST', path: '/auth/login', body });
}
