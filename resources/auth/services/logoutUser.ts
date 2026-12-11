import { appClient } from '@/src/utils/appClient';

export function logoutUserService() {
  return appClient.post<null>('/api/auth/logout', { body: {} });
}
