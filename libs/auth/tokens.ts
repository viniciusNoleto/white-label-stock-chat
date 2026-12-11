import 'server-only';

export const ACCESS_TOKEN_COOKIE = 'stock_chat_access_token';
export const REFRESH_TOKEN_COOKIE = 'stock_chat_refresh_token';

// O cookie morre antes do token da API: "cookie presente" implica "token válido", e o `proxy.ts`
// decide renovar só pela ausência do cookie, sem consultar a API a cada navegação.
export const COOKIE_EARLY_EXPIRY_S = 15;

export const SESSION_SHARE_WINDOW_MS = 1000 * 5;
