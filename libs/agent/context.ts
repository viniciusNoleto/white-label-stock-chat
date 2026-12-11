import 'server-only';

import type { ApiUserContext } from '@/libs/auth/session';
import type { ToolContext } from '@/libs/mcp/types';
import { SUPPORTED_LOCALES, type SupportedLocale } from '@/shared/constants/locale';

export function requestLocale(request: Request): SupportedLocale {
  const header = request.headers.get('x-locale')?.toLowerCase();

  return SUPPORTED_LOCALES.includes(header as SupportedLocale) ? header as SupportedLocale : 'pt-br';
}

export function toolContextFrom(context: ApiUserContext, locale: SupportedLocale): ToolContext {
  return { token: context.accessToken, isAdmin: context.user.is_admin, locale };
}
