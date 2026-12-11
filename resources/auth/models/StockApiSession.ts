import type { IAuthUser } from './AuthUser';

export interface IStockApiSession {
  user: IAuthUser;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
}
