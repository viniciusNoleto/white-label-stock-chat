import { describe, expect, it } from 'vitest';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as listConversations } from '@/app/api/chat/conversations/route';
import { ADMIN_COOKIE, apiRequest, installFakes, readSetCookies } from './helpers';

describe('autenticação', () => {
  it('login grava os tokens em cookies httpOnly e devolve só o usuário', async () => {
    installFakes();

    const response = await login(apiRequest('/api/auth/login', { method: 'POST', body: { email: 'admin@test.com', password: 'secret123' } }));
    const body = await response.json();
    const cookies = readSetCookies(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({ user: expect.objectContaining({ email: 'admin@test.com', is_admin: true }) });
    expect(JSON.stringify(body)).not.toContain('admin-token');
    expect(cookies.stock_chat_access_token.value).toBe('admin-token');
    expect(cookies.stock_chat_access_token.raw).toMatch(/HttpOnly/i);
    expect(cookies.stock_chat_refresh_token.raw).toMatch(/HttpOnly/i);
  });

  it('credenciais erradas repassam o erro da API sem gravar cookies', async () => {
    installFakes();

    const response = await login(apiRequest('/api/auth/login', { method: 'POST', body: { email: 'admin@test.com', password: 'errada' } }));

    expect(response.status).toBe(422);
    expect(readSetCookies(response).stock_chat_access_token).toBeUndefined();
  });

  it('rotas do chat exigem sessão', async () => {
    installFakes();

    expect((await listConversations(apiRequest('/api/chat/conversations'))).status).toBe(401);
    expect((await listConversations(apiRequest('/api/chat/conversations', { cookie: 'stock_chat_access_token=invalido' }))).status).toBe(401);
  });

  it('logout revoga na API e limpa os cookies', async () => {
    const { api } = installFakes();

    const response = await logout(apiRequest('/api/auth/logout', { method: 'POST', cookie: ADMIN_COOKIE, body: {} }));
    const cookies = readSetCookies(response);

    expect(response.status).toBe(200);
    expect(api.requests).toContain('POST /auth/logout');
    expect(cookies.stock_chat_access_token.value).toBe('');
  });
});
