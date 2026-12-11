// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STOCK_TOOLS, findStockTool, toolsForUser, toolsInGroups } from '@/libs/mcp/catalog';
import type { ToolContext } from '@/libs/mcp/types';

const ctx: ToolContext = { token: 'token', locale: 'pt-br', isAdmin: true };

// Todas as rotas da API de estoque (php artisan route:list --path=api), com a ferramenta MCP que as usa.
// Login, cadastro, refresh e logout são rotas do próprio Next (sessão em cookie), não ferramentas.
const ENDPOINTS: { method: string; path: string; tool: string; args: Record<string, unknown> }[] = [
  { method: 'GET', path: '/auth/me', tool: 'me_get', args: {} },
  { method: 'PUT', path: '/auth/password', tool: 'password_change', args: { current_password: 'old-password', password: 'new-password' } },
  { method: 'GET', path: '/dashboard', tool: 'dashboard_get', args: {} },
  { method: 'GET', path: '/delivery-packages', tool: 'packages_list', args: {} },
  { method: 'POST', path: '/delivery-packages', tool: 'package_create', args: { items: [{ product_id: 1, quantity: '2' }] } },
  { method: 'GET', path: '/delivery-packages/7', tool: 'package_get', args: { id: 7 } },
  { method: 'PATCH', path: '/delivery-packages/7', tool: 'package_update', args: { id: 7, recipient: 'Loja' } },
  { method: 'DELETE', path: '/delivery-packages/7', tool: 'package_delete', args: { id: 7 } },
  { method: 'POST', path: '/delivery-packages/7/deliver', tool: 'package_deliver', args: { id: 7 } },
  { method: 'GET', path: '/item-categories', tool: 'categories_list', args: {} },
  { method: 'POST', path: '/item-categories', tool: 'category_create', args: { name: 'Doces', color_hex: '#6F1FF9' } },
  { method: 'GET', path: '/item-categories/7', tool: 'category_get', args: { id: 7 } },
  { method: 'PATCH', path: '/item-categories/7', tool: 'category_update', args: { id: 7, name: 'Salgados' } },
  { method: 'DELETE', path: '/item-categories/7', tool: 'category_delete', args: { id: 7 } },
  { method: 'GET', path: '/items', tool: 'items_list', args: {} },
  { method: 'POST', path: '/items', tool: 'items_create', args: { product_id: 1, quantity: '3', produced_at: '2026-01-01' } },
  { method: 'POST', path: '/items', tool: 'stock_entry', args: { items: [{ product_id: 1, quantity: '3' }], produced_at: '2026-01-01' } },
  { method: 'GET', path: '/items/7', tool: 'item_get', args: { id: 7 } },
  { method: 'PATCH', path: '/items/7', tool: 'item_update', args: { id: 7, storage_id: 2 } },
  { method: 'PATCH', path: '/items/7', tool: 'item_adjust_quantity', args: { id: 7, mode: 'add', quantity: '1' } },
  { method: 'DELETE', path: '/items/7', tool: 'item_write_off', args: { id: 7, reason: 'expired' } },
  { method: 'GET', path: '/products', tool: 'products_list', args: {} },
  { method: 'POST', path: '/products', tool: 'product_create', args: { name: 'Bolo', unit_id: 1 } },
  { method: 'GET', path: '/products/7', tool: 'product_get', args: { id: 7 } },
  { method: 'PATCH', path: '/products/7', tool: 'product_update', args: { id: 7, name: 'Bolo de fubá' } },
  { method: 'DELETE', path: '/products/7', tool: 'product_delete', args: { id: 7 } },
  { method: 'GET', path: '/registration-requests', tool: 'registration_requests_list', args: {} },
  { method: 'DELETE', path: '/registration-requests/7', tool: 'registration_reject', args: { id: 7 } },
  { method: 'POST', path: '/registration-requests/7/approve', tool: 'registration_approve', args: { id: 7 } },
  { method: 'GET', path: '/stock', tool: 'stock_list', args: {} },
  { method: 'GET', path: '/stock-movements', tool: 'movements_list', args: {} },
  { method: 'GET', path: '/stock-movements/summary', tool: 'movements_summary', args: {} },
  { method: 'GET', path: '/storages', tool: 'storages_list', args: {} },
  { method: 'POST', path: '/storages', tool: 'storage_create', args: { name: 'Freezer' } },
  { method: 'GET', path: '/storages/7', tool: 'storage_get', args: { id: 7 } },
  { method: 'PATCH', path: '/storages/7', tool: 'storage_update', args: { id: 7, name: 'Freezer 2' } },
  { method: 'DELETE', path: '/storages/7', tool: 'storage_delete', args: { id: 7 } },
  { method: 'GET', path: '/units', tool: 'units_list', args: {} },
  { method: 'POST', path: '/units', tool: 'unit_create', args: { name: 'Quilograma', abbreviation: 'kg' } },
  { method: 'GET', path: '/units/7', tool: 'unit_get', args: { id: 7 } },
  { method: 'PATCH', path: '/units/7', tool: 'unit_update', args: { id: 7, abbreviation: 'kg' } },
  { method: 'DELETE', path: '/units/7', tool: 'unit_delete', args: { id: 7 } },
  { method: 'GET', path: '/users', tool: 'users_list', args: {} },
  { method: 'DELETE', path: '/users/7', tool: 'user_delete', args: { id: 7 } },
  { method: 'PUT', path: '/users/7/password', tool: 'user_reset_password', args: { id: 7, password: 'new-password' } },
];

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ success: true, message: { 'pt-br': 'ok', 'es-mx': 'ok', 'en-us': 'ok' }, data: { items: [], meta: { page: 1, per_page: 20, total: 0, last_page: 1 }, user: { id: 1, name: 'A', email: 'a@a', is_admin: true }, period: { days: 7, from: '2026-01-01', to: '2026-01-07' }, stock: {}, deliveries: {}, losses: {}, activity: [], restock: [], expiration_alerts: [], top_delivered: [], code: 'X', product: { name: 'P', unit: {} } } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('catálogo MCP', () => {
  it('tem nomes únicos e grupos, descrições e esquemas em todas as ferramentas', () => {
    const names = STOCK_TOOLS.map(tool => tool.name);

    expect(new Set(names).size).toBe(names.length);
    STOCK_TOOLS.forEach((tool) => {
      expect(tool.description.length, tool.name).toBeGreaterThan(10);
      expect(tool.group, tool.name).toBeTruthy();
    });
  });

  it('toda ferramenta de escrita exige formulário ou confirmação, e toda leitura tem visualização', () => {
    STOCK_TOOLS.forEach((tool) => {
      if (tool.readOnly) expect(tool.interaction, tool.name).toBe('auto');
      if (tool.readOnly) expect(tool.view, tool.name).toBeTruthy();
      if (!tool.readOnly) expect(['confirm', 'form'], tool.name).toContain(tool.interaction);
      if (tool.interaction === 'form') expect(tool.form?.fields.length, tool.name).toBeGreaterThan(0);
    });
  });

  it('esconde as ferramentas de administração de quem não é administrador', () => {
    const regular = toolsForUser(false).map(tool => tool.name);

    expect(regular).not.toContain('users_list');
    expect(regular).not.toContain('registration_approve');
    expect(toolsForUser(true).map(tool => tool.name)).toContain('users_list');
    expect(toolsInGroups(['admin'], false).map(tool => tool.name)).toEqual(['lookup']);
  });

  it('cobre todas as rotas da API com uma ferramenta', () => {
    const covered = new Set(ENDPOINTS.map(endpoint => endpoint.tool));
    const uncovered = STOCK_TOOLS.filter(tool => tool.name !== 'lookup' && !covered.has(tool.name)).map(tool => tool.name);

    expect(uncovered).toEqual([]);
  });

  it.each(ENDPOINTS)('$tool chama $method $path', async ({ method, path, tool: name, args }) => {
    const tool = findStockTool(name)!;
    const parsed = (await import('zod')).z.object(tool.input).strict().parse(args);

    await tool.run(ctx, parsed);

    const calls = fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${new URL(String(url)).pathname.replace(/^\/api/, '')}`);

    expect(calls).toContain(`${method} ${path}`);
  });
});

describe('entrada de vários produtos (stock_entry)', () => {
  const PRODUCTS = [
    { id: 39, name: 'Bolo Ninho com Morango', sku: 'BOL-NINHO', is_atomic: true, unit: { abbreviation: 'un' } },
    { id: 24, name: 'Morango fresco', sku: 'MORANGO', is_atomic: false, unit: { abbreviation: 'kg' } },
    { id: 26, name: 'Caixa para bolo 25 cm com visor', sku: 'CX-25', is_atomic: true, unit: { abbreviation: 'un' } },
    { id: 40, name: 'Leite integral', sku: 'LEITE', is_atomic: false, unit: { abbreviation: 'L' } },
    { id: 9, name: 'Leite em pó integral', sku: 'LEI-PO', is_atomic: false, unit: { abbreviation: 'kg' } },
  ];

  const ok = (data: unknown) => new Response(JSON.stringify({ success: true, message: { 'pt-br': 'ok', 'es-mx': 'ok', 'en-us': 'ok' }, data }), { status: 200, headers: { 'content-type': 'application/json' } });

  it('acha cada produto pelo nome, com plural e preferindo o nome igual', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const search = (new URL(url).searchParams.get('search') ?? '').toLowerCase();

      return ok({ items: PRODUCTS.filter(product => product.name.toLowerCase().includes(search)), meta: { page: 1, per_page: 10, total: 1, last_page: 1 } });
    });

    const resolved = await findStockTool('stock_entry')!.resolve!(ctx, { items: [
      { product: 'caixas para bolo 25 cm com visor', quantity: '15' },
      { product: 'leite integral', quantity: '6' },
      { product: 'morango fresco', quantity: '25' },
      { product: 'morango', quantity: '8' },
      { product: 'chocolate belga', quantity: '1' },
    ] });

    expect(resolved.items).toEqual([{ product_id: 26, quantity: '15' }, { product_id: 40, quantity: '6' }, { product_id: 24, quantity: '25' }, { product_id: 24, quantity: '8' }, { quantity: '1' }]);
  });

  it('armazenamento geral vale para as linhas que não têm o seu', async () => {
    const resolved = await findStockTool('stock_entry')!.resolve!(ctx, { storage_id: 3, items: [{ product_id: 1, quantity: '2' }, { product_id: 2, quantity: '3', storage_id: 5 }] });

    expect(resolved).toEqual({ items: [{ product_id: 1, quantity: '2', storage_id: 3 }, { product_id: 2, quantity: '3', storage_id: 5 }] });
  });

  it('grava uma entrada por linha, sem consumir receita, e avisa se parar no meio', async () => {
    let calls = 0;

    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      calls += 1;
      const body = JSON.parse(String(init?.body));

      expect(body.consume_components).toBe(false);

      if (calls === 2) return new Response(JSON.stringify({ success: false, message: { 'pt-br': 'Produto não encontrado.', 'es-mx': 'x', 'en-us': 'x' }, data: null }), { status: 404, headers: { 'content-type': 'application/json' } });

      return ok({ items: [{ id: calls, code: `P-${calls}`, quantity: body.quantity, product: { name: 'P', unit: { abbreviation: 'kg' } } }] });
    });

    const outcome = await findStockTool('stock_entry')!.run(ctx, { items: [{ product_id: 1, quantity: '2' }, { product_id: 2, quantity: '3' }] });

    expect(outcome.ok).toBe(true);
    expect(outcome.ok && outcome.data.items).toHaveLength(1);
    expect(outcome.ok && outcome.summary).toContain('Registradas 1 de 2');
  });
});
