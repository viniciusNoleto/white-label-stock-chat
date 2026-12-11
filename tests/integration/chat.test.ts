import { describe, expect, it } from 'vitest';
import { GET as listConversations, POST as createConversation } from '@/app/api/chat/conversations/route';
import { DELETE as deleteConversation, GET as getConversation, PATCH as renameConversation } from '@/app/api/chat/conversations/[id]/route';
import { POST as runAction } from '@/app/api/chat/conversations/[id]/actions/route';
import { POST as sendMessage } from '@/app/api/chat/conversations/[id]/messages/route';
import { POST as interact } from '@/app/api/chat/blocks/[id]/interaction/route';
import { POST as queryBlock } from '@/app/api/chat/blocks/[id]/query/route';
import { GET as getOptions } from '@/app/api/chat/options/[source]/route';
import { POST as mcp } from '@/app/api/mcp/route';
import { listVisibleMessagesRepository, listRecentMessagesRepository } from '@/src/resources/conversation/repositories/messages';
import { ADMIN_COOKIE, MEMBER_COOKIE, apiRequest, installFakes, readEvents, routeParams } from './helpers';

async function newConversation(cookie = ADMIN_COOKIE) {
  const response = await createConversation(apiRequest('/api/chat/conversations', { method: 'POST', cookie, body: {} }));

  return (await response.json()).data.id as string;
}

async function action(conversationId: string, tool: string, args: Record<string, unknown> = {}, cookie = ADMIN_COOKIE) {
  const response = await runAction(apiRequest(`/api/chat/conversations/${conversationId}/actions`, { method: 'POST', cookie, body: { tool, args } }), routeParams({ id: conversationId }));

  return { status: response.status, block: (await response.json()).data };
}

async function interaction(blockId: string, body: Record<string, unknown>, cookie = ADMIN_COOKIE) {
  const response = await interact(apiRequest(`/api/chat/blocks/${blockId}/interaction`, { method: 'POST', cookie, body }), routeParams({ id: blockId }));

  return { status: response.status, block: (await response.json()).data };
}

describe('conversas', () => {
  it('cria, lista, renomeia e exclui, sempre isoladas por usuário', async () => {
    installFakes();

    const id = await newConversation();

    expect((await (await listConversations(apiRequest('/api/chat/conversations', { cookie: ADMIN_COOKIE }))).json()).data).toHaveLength(1);
    expect((await (await listConversations(apiRequest('/api/chat/conversations', { cookie: MEMBER_COOKIE }))).json()).data).toHaveLength(0);
    expect((await getConversation(apiRequest(`/api/chat/conversations/${id}`, { cookie: MEMBER_COOKIE }), routeParams({ id }))).status).toBe(404);

    const renamed = await renameConversation(apiRequest(`/api/chat/conversations/${id}`, { method: 'PATCH', cookie: ADMIN_COOKIE, body: { title: 'Produção' } }), routeParams({ id }));
    expect((await renamed.json()).data.title).toBe('Produção');

    expect((await deleteConversation(apiRequest(`/api/chat/conversations/${id}`, { method: 'DELETE', cookie: MEMBER_COOKIE }), routeParams({ id }))).status).toBe(404);
    expect((await deleteConversation(apiRequest(`/api/chat/conversations/${id}`, { method: 'DELETE', cookie: ADMIN_COOKIE }), routeParams({ id }))).status).toBe(200);
    expect((await getConversation(apiRequest(`/api/chat/conversations/${id}`, { cookie: ADMIN_COOKIE }), routeParams({ id }))).status).toBe(404);
  });
});

describe('ações pela interface (sem modelo)', () => {
  it('leitura vira bloco de visualização e paginação repete a ferramenta', async () => {
    const { api } = installFakes();
    const id = await newConversation();

    api.units.push({ id: 50, name: 'Litro', abbreviation: 'L' });

    const { block } = await action(id, 'units_list', { per_page: 1 });

    expect(block).toMatchObject({ kind: 'view', status: 'done', payload: { view: 'units', data: { meta: { total: 2, last_page: 2 } } } });

    const response = await queryBlock(apiRequest(`/api/chat/blocks/${block.id}/query`, { method: 'POST', cookie: ADMIN_COOKIE, body: { page: 2 } }), routeParams({ id: block.id }));
    const paged = (await response.json()).data;

    expect(paged.args).toMatchObject({ page: 2, per_page: 1 });
    expect(paged.payload.data.items).toEqual([expect.objectContaining({ name: 'Litro' })]);
  });

  it('criação abre formulário; o envio grava na API, registra nota para o modelo e não executa duas vezes', async () => {
    const { api } = installFakes();
    const id = await newConversation();

    const { block } = await action(id, 'unit_create');
    expect(block).toMatchObject({ kind: 'form', status: 'pending' });

    const invalid = await interaction(block.id, { action: 'submit', values: { name: '', abbreviation: 'L' } });
    expect(invalid.status).toBe(422);

    const done = await interaction(block.id, { action: 'submit', values: { name: 'Litro', abbreviation: 'L' } });

    expect(done.status).toBe(200);
    expect(done.block).toMatchObject({ status: 'done', payload: { result: { view: 'unit', data: expect.objectContaining({ name: 'Litro' }) } } });
    expect(api.units.map(unit => unit.name)).toContain('Litro');
    expect((await listRecentMessagesRepository(id, 50)).some(row => row.role === 'note' && row.content.includes('unit_create'))).toBe(true);
    expect((await listVisibleMessagesRepository(id)).some(row => row.role === 'note')).toBe(false);

    expect((await interaction(block.id, { action: 'submit', values: { name: 'Litro', abbreviation: 'L' } })).status).toBe(409);
  });

  it('exclusão pede confirmação com o registro identificado; cancelar não chama a API', async () => {
    const { api } = installFakes();
    const id = await newConversation();

    const first = await action(id, 'unit_delete', { id: 1 });

    expect(first.block).toMatchObject({ kind: 'confirm', status: 'pending', payload: { destructive: true } });
    expect(first.block.subject).toContain('Quilograma');

    await interaction(first.block.id, { action: 'cancel' });
    expect(api.requests).not.toContain('DELETE /units/1');

    const second = await action(id, 'unit_delete', { id: 1 });
    const confirmed = await interaction(second.block.id, { action: 'confirm' });

    expect(confirmed.block.status).toBe('done');
    expect(api.requests).toContain('DELETE /units/1');
  });

  it('edição parcial pré-preenche e envia só o campo alterado', async () => {
    const { api } = installFakes();
    const id = await newConversation();

    const { block } = await action(id, 'unit_update', { id: 1 });
    expect(block.payload.values).toEqual({ name: 'Quilograma', abbreviation: 'kg' });

    await interaction(block.id, { action: 'submit', values: { name: 'Quilo', abbreviation: 'kg' } });

    expect(api.units[0]).toEqual({ id: 1, name: 'Quilo', abbreviation: 'kg' });
  });

  it('ferramentas de administração são bloqueadas para membros', async () => {
    installFakes();
    const id = await newConversation(MEMBER_COOKIE);

    expect((await action(id, 'users_list', {}, MEMBER_COOKIE)).status).toBe(403);
    expect((await action(id, 'ferramenta_inexistente', {}, MEMBER_COOKIE)).status).toBe(422);
  });

  it('opções dos selects buscam na API e resolvem ids fora da primeira página', async () => {
    installFakes();

    const response = await getOptions(apiRequest('/api/chat/options/units?search=quilo', { cookie: ADMIN_COOKIE }), routeParams({ source: 'units' }));

    expect((await response.json()).data).toEqual([{ value: '1', label: 'Quilograma (kg)', record: expect.objectContaining({ id: 1, abbreviation: 'kg' }) }]);
    expect((await getOptions(apiRequest('/api/chat/options/users', { cookie: MEMBER_COOKIE }), routeParams({ source: 'users' }))).status).toBe(403);
  });
});

describe('mensagens com o modelo', () => {
  it('leitura: chama a ferramenta, mostra o bloco e responde em texto curto', async () => {
    const { llmRequests } = installFakes({ llm: [{ toolCalls: [{ name: 'units_list', arguments: {} }] }, { content: '<think>ok</think>Há 1 unidade: kg.' }] });
    const id = await newConversation();

    const response = await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'quais unidades existem?' } }), routeParams({ id }));
    const events = await readEvents(response);

    expect(events.map(event => event.type)).toEqual(expect.arrayContaining(['status', 'block', 'message', 'done']));
    expect(events.find(event => event.type === 'block').block).toMatchObject({ kind: 'view', tool: 'units_list' });
    expect(events.find(event => event.type === 'message').message.content).toBe('Há 1 unidade: kg.');
    expect(llmRequests[0].tools.map((tool: any) => tool.function.name)).toContain('units_list');
    expect(llmRequests[1].messages.at(-1)).toMatchObject({ role: 'tool' });

    const detail = (await (await getConversation(apiRequest(`/api/chat/conversations/${id}`, { cookie: ADMIN_COOKIE }), routeParams({ id }))).json()).data;

    expect(detail.conversation.title).toBe('quais unidades existem?');
    expect(detail.timeline.map((entry: any) => entry.type)).toEqual(['message', 'block', 'message']);
  });

  it('escrita: abre um formulário por item pedido, sem gravar nada, e não repete o mesmo', async () => {
    const { api, llmRequests } = installFakes({ llm: [
      { toolCalls: [{ name: 'unit_create', arguments: { name: 'Litro' } }] },
      { toolCalls: [{ name: 'unit_create', arguments: { name: 'Metro' } }] },
      { toolCalls: [{ name: 'unit_create', arguments: { name: 'Metro' } }] },
    ] });
    const id = await newConversation();

    const events = await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'cria as unidades litro e metro' } }), routeParams({ id })));
    const blocks = events.filter(event => event.type === 'block').map(event => event.block);

    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ kind: 'form', status: 'pending', payload: { values: { name: 'Litro' } } });
    expect(blocks[1]).toMatchObject({ kind: 'form', status: 'pending', payload: { values: { name: 'Metro' } } });
    expect(api.requests.filter(request => request.startsWith('POST /units'))).toEqual([]);
    expect(llmRequests).toHaveLength(3);
  });

  it('compra declarada: o modelo só extrai os itens, sem o histórico, e abre um formulário único de entrada', async () => {
    const { api, llmRequests } = installFakes({ llm: [
      { content: 'Há 1 unidade.' },
      { toolCalls: [{ name: 'stock_entry', arguments: { items: [{ product: 'farinha', quantity: '10' }, { product: 'ovos', quantity: '12' }] } }] },
    ] });
    const id = await newConversation();

    await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'quais unidades existem?' } }), routeParams({ id })));
    const events = await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'Comprei 10 kg de farinha e 12 ovos' } }), routeParams({ id })));
    const blocks = events.filter(event => event.type === 'block').map(event => event.block);

    expect(llmRequests).toHaveLength(2);
    expect(llmRequests[1].messages.map((message: any) => message.role)).toEqual(['system', 'user']);
    expect(llmRequests[1].tools.map((tool: any) => tool.function.name)).toEqual(['stock_entry', 'ui_ask_choice']);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ kind: 'form', tool: 'stock_entry', status: 'pending', payload: { values: { items: [{ quantity: '10' }, { quantity: '12' }] } } });
    expect(api.requests.filter(request => request.startsWith('POST /items'))).toEqual([]);
  });

  it('pedido de cadastro respondido só em texto abre o formulário mesmo assim', async () => {
    installFakes({ llm: [{ content: 'Preciso do nome e da unidade.' }] });
    const id = await newConversation();

    const events = await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'quero criar um produto novo' } }), routeParams({ id })));

    expect(events.find(event => event.type === 'block')?.block).toMatchObject({ kind: 'form', tool: 'product_create', status: 'pending' });
    expect(events.some(event => event.type === 'message')).toBe(false);
  });

  it('o modelo nunca vê campos de senha', async () => {
    const { llmRequests } = installFakes({ llm: [{ content: 'Ok.' }] });
    const id = await newConversation();

    await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'quero trocar minha senha' } }), routeParams({ id })));

    const tool = llmRequests[0].tools.find((current: any) => current.function.name === 'password_change');

    expect(tool).toBeDefined();
    expect(JSON.stringify(tool)).not.toContain('current_password');
  });

  it('modelo fora do ar vira evento de erro, sem derrubar a rota', async () => {
    installFakes({ llmDown: true });
    const id = await newConversation();

    const events = await readEvents(await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: 'oi' } }), routeParams({ id })));

    expect(events.at(-1).type === 'error' || events.some(event => event.type === 'error')).toBe(true);
  });

  it('rejeita mensagem vazia', async () => {
    installFakes();
    const id = await newConversation();

    expect((await sendMessage(apiRequest(`/api/chat/conversations/${id}/messages`, { method: 'POST', cookie: ADMIN_COOKIE, body: { content: '  ' } }), routeParams({ id }))).status).toBe(422);
  });
});

describe('servidor MCP externo', () => {
  it('exige bearer e lista as ferramentas conforme o perfil', async () => {
    installFakes();

    const rpc = (token: string | null, body: unknown) => mcp(new Request('http://localhost:3000/api/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }));

    expect((await rpc(null, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(401);

    const init = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } };
    expect((await rpc('member-token', init)).status).toBe(200);

    const list = async (token: string) => (await (await rpc(token, { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json()).result.tools.map((tool: any) => tool.name);

    expect(await list('member-token')).not.toContain('users_list');
    expect(await list('admin-token')).toContain('users_list');
  });
});
