import { ApiMessage } from '@/src/shared/types/api';
import i18n from '@/libs/i18n';

export type AppApiResponse<T> = {
  success: boolean;
  message: ApiMessage;
  data: T;
};

// Resposta não-JSON: página de erro do proxy enquanto o app reinicia.
const UNAVAILABLE_MESSAGE: ApiMessage = {
  'pt-br': 'O servidor está indisponível no momento. Tente novamente em instantes.',
  'es-mx': 'El servidor no está disponible en este momento. Inténtalo de nuevo en unos instantes.',
  'en-us': 'The server is unavailable right now. Please try again in a moment.',
};

async function parseResponse<T>(res: Response): Promise<AppApiResponse<T>> {
  try {
    return await res.json();
  } catch {
    return { success: false, message: UNAVAILABLE_MESSAGE, data: null as T };
  }
}

const REFRESH_PATH = '/api/auth/token/refresh';

const NO_REFRESH_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/logout', REFRESH_PATH];

// Um único refresh em voo por aba: o servidor revoga a família inteira se um refresh já rotacionado
// for reapresentado. 409 = outra réplica/aba acabou de rotacionar e o cookie novo já chegou: repete.
let refreshInFlight: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(REFRESH_PATH, { method: 'POST' })
    .then(res => res.ok || res.status === 409)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

function goToLogin() {
  if (typeof window !== 'undefined') window.location.assign('/auth/login');
}

function withLocale(options: RequestInit): RequestInit {
  return { ...options, headers: { ...(options.headers as Record<string, string> | undefined), 'x-locale': i18n.language } };
}

async function fetchWithSessionRefresh(url: string, rawOptions: RequestInit): Promise<Response> {
  const options = withLocale(rawOptions);
  const res = await fetch(url, options);

  if (res.status !== 401 || NO_REFRESH_PATHS.includes(url.split('?')[0])) return res;

  if (!await refreshSession()) {
    goToLogin();
    return res;
  }

  const retried = await fetch(url, options);

  if (retried.status === 401) goToLogin();

  return retried;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<AppApiResponse<T>> {
  const res = await fetchWithSessionRefresh(url, options);
  const data = await parseResponse<T>(res);

  if (data.success) return data;

  throw data;
}

export const appClient = {
  async stream(url: string, options: { body: any; signal?: AbortSignal }): Promise<Response> {
    const res = await fetchWithSessionRefresh(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
      signal: options.signal,
    });

    if (!res.ok || !res.body) throw await parseResponse<null>(res);

    return res;
  },
  get<T>(url: string, options?: { signal?: AbortSignal }): Promise<AppApiResponse<T>> {
    return request<T>(url, { signal: options?.signal });
  },
  post<T>(url: string, options: { body: any; signal?: AbortSignal }): Promise<AppApiResponse<T>> {
    return request<T>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
      signal: options.signal,
    });
  },
  put<T>(url: string, options: { body: any }): Promise<AppApiResponse<T>> {
    return request<T>(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
    });
  },
  patch<T>(url: string, options: { body: any }): Promise<AppApiResponse<T>> {
    return request<T>(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
    });
  },
  delete<T>(url: string): Promise<AppApiResponse<T>> {
    return request<T>(url, { method: 'DELETE' });
  },
};
