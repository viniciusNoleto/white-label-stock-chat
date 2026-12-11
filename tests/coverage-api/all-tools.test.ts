import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { connectInMemoryClient } from '@/libs/mcp/server';
import { STOCK_TOOLS, toolsForUser } from '@/libs/mcp/catalog';
import { callMcpTool } from '@/libs/agent/mcpCall';
import { businessToday } from '@/libs/agent/prompt';
import { loginStockApiRepository } from '@/src/resources/auth/repositories/loginStockApi';
import { registerStockApiRepository } from '@/src/resources/auth/repositories/registerStockApi';
import type { ToolContext } from '@/libs/mcp/types';

// Roda TODAS as ferramentas MCP contra a API de estoque de verdade (dados de desenvolvimento), num ciclo completo.
// Credenciais de um administrador em COVERAGE_API_EMAIL/COVERAGE_API_PASSWORD. Cria registros com sufixo único.
const EMAIL = process.env.COVERAGE_API_EMAIL;
const PASSWORD = process.env.COVERAGE_API_PASSWORD;
const RUN = Date.now().toString(36);
const TODAY = businessToday(process.env.BUSINESS_TIMEZONE || 'America/Sao_Paulo');

const used = new Set<string>();
const ids: Record<string, number> = {};

let admin: Client;
let closeAdmin: () => Promise<void>;

async function call(name: string, args: Record<string, unknown> = {}, client = admin) {
  used.add(name);
  const outcome = await callMcpTool(client, name, args);

  if (!outcome.ok) throw new Error(`${name} falhou: ${outcome.summary}`);

  return outcome;
}

describe.skipIf(!EMAIL || !PASSWORD)('cobertura de todas as ferramentas contra a API real', () => {
  beforeAll(async () => {
    const session = await loginStockApiRepository({ email: EMAIL!, password: PASSWORD! });

    if (!session.ok) throw new Error(`Login falhou (${session.status}). A API limita 5 logins por minuto.`);
    if (!session.data.user.is_admin) throw new Error('COVERAGE_API_EMAIL precisa ser administrador.');

    const ctx: ToolContext = { token: session.data.access_token, locale: 'pt-br', isAdmin: true };
    ({ client: admin, close: closeAdmin } = await connectInMemoryClient(ctx));
  });

  afterAll(async () => {
    await closeAdmin?.();
  });

  it('expõe pelo MCP todas as ferramentas do catálogo, com recursos e prompts', async () => {
    const { tools } = await admin.listTools();

    expect(tools.map(tool => tool.name).sort()).toEqual(toolsForUser(true).map(tool => tool.name).sort());
    expect((await admin.listResources()).resources.map(resource => resource.uri)).toContain('stock://glossary');
    expect((await admin.listPrompts()).prompts.length).toBeGreaterThanOrEqual(4);
  });

  it('conta e painel', async () => {
    expect((await call('me_get')).data.email).toBe(EMAIL);
    expect((await call('dashboard_get', { period: 30 })).data.period.days).toBe(30);
  });

  it('cadastros: unidades, categorias e armazenamentos', async () => {
    ids.unit = (await call('unit_create', { name: `Quilo ${RUN}`, abbreviation: `k${RUN}`.slice(0, 20) })).data.id;
    expect((await call('unit_get', { id: ids.unit })).data.name).toBe(`Quilo ${RUN}`);
    expect((await call('unit_update', { id: ids.unit, name: `Quilograma ${RUN}` })).data.name).toBe(`Quilograma ${RUN}`);
    expect((await call('units_list', { search: RUN })).data.items).toHaveLength(1);

    ids.category = (await call('category_create', { name: `Doces ${RUN}`, color_hex: '#6F1FF9' })).data.id;
    await call('category_get', { id: ids.category });
    expect((await call('category_update', { id: ids.category, color_hex: '#2482ED' })).data.color_hex).toBe('#2482ED');
    expect((await call('categories_list', { search: RUN })).data.items).toHaveLength(1);

    ids.storage = (await call('storage_create', { name: `Freezer ${RUN}`, description: 'Teste de cobertura' })).data.id;
    ids.storage2 = (await call('storage_create', { name: `Prateleira ${RUN}` })).data.id;
    await call('storage_get', { id: ids.storage });
    expect((await call('storage_update', { id: ids.storage2, description: null })).data.description).toBeNull();
    expect((await call('storages_list', { search: RUN })).data.items).toHaveLength(2);
  });

  it('produtos: matéria-prima e receita', async () => {
    ids.flour = (await call('product_create', { name: `Farinha ${RUN}`, unit_id: ids.unit, is_atomic: false, shelf_life_days: 30, category_ids: [ids.category] })).data.id;
    ids.cake = (await call('product_create', { name: `Bolo ${RUN}`, unit_id: ids.unit, is_atomic: true, shelf_life_days: 5, components: [{ id: ids.flour, quantity_required: '0.5' }] })).data.id;

    expect((await call('product_get', { id: ids.cake })).data.components).toEqual([expect.objectContaining({ id: ids.flour })]);
    expect((await call('product_update', { id: ids.cake, sku: `BOLO-${RUN}`.toUpperCase() })).data.sku).toBe(`BOLO-${RUN}`.toUpperCase());
    expect((await call('products_list', { search: RUN })).data.items).toHaveLength(2);

    const lookup = await call('lookup', { kind: 'product', query: `bolo ${RUN}` });
    expect(lookup.data.candidates.map((candidate: any) => candidate.id)).toContain(ids.cake);
  });

  it('estoque: entrada, produção com consumo da receita, ajustes e transferência', async () => {
    ids.flourItem = (await call('items_create', { product_id: ids.flour, quantity: '10', produced_at: TODAY, storage_id: ids.storage })).data.items[0].id;
    const cakes = (await call('items_create', { product_id: ids.cake, quantity: '2', produced_at: TODAY, storage_id: ids.storage, consume_components: true })).data.items;
    ids.cakeItem = cakes[0].id;

    expect(Number((await call('item_get', { id: ids.flourItem })).data.quantity)).toBe(9);

    await call('item_update', { id: ids.flourItem, storage_id: ids.storage2 });
    expect(Number((await call('item_adjust_quantity', { id: ids.flourItem, mode: 'add', quantity: '1' })).data.quantity)).toBe(10);
    expect(Number((await call('item_adjust_quantity', { id: ids.flourItem, mode: 'subtract', quantity: '2' })).data.quantity)).toBe(8);
    expect(Number((await call('item_adjust_quantity', { id: ids.flourItem, mode: 'set', quantity: '5' })).data.quantity)).toBe(5);

    expect((await call('items_list', { product_id: ids.flour })).data.items).toHaveLength(1);
    expect((await call('items_list', { expiration: 'valid', search: RUN.toUpperCase() })).data).toBeDefined();

    const entry = (await call('stock_entry', { items: [{ product_id: ids.flour, quantity: '3' }], produced_at: TODAY })).data.items;
    expect(entry).toHaveLength(1);
    await call('item_write_off', { id: entry[0].id, reason: 'damaged' });
    expect((await call('stock_list', { search: RUN })).data.items.length).toBeGreaterThan(0);
  });

  it('entregas: monta, edita, entrega e exclui pacote', async () => {
    ids.package = (await call('package_create', { items: [{ product_id: ids.cake, quantity: '1' }], recipient: `Loja ${RUN}` })).data.id;

    expect((await call('package_get', { id: ids.package })).data.status).toBe('pending');
    expect((await call('package_update', { id: ids.package, notes: 'Frágil' })).data.notes).toBe('Frágil');
    expect((await call('packages_list', { status: 'pending' })).data.items.map((pkg: any) => pkg.id)).toContain(ids.package);
    expect((await call('package_deliver', { id: ids.package })).data.status).toBe('delivered');

    const draft = (await call('package_create', { items: [{ product_id: ids.cake, quantity: '1' }] })).data.id;
    await call('package_delete', { id: draft });
  });

  it('baixa e auditoria', async () => {
    await call('item_write_off', { id: ids.flourItem, reason: 'damaged' });

    const movements = await call('movements_list', { product_id: ids.flour });
    const types = movements.data.items.map((movement: any) => movement.type);

    expect(types).toEqual(expect.arrayContaining(['entry', 'consumption', 'adjustment', 'transfer', 'write_off']));
    expect((await call('movements_summary', { type: 'write_off', date_from: TODAY, date_to: TODAY })).data.items.length).toBeGreaterThan(0);
  });

  it('exclusões de cadastros sem uso', async () => {
    const product = (await call('product_create', { name: `Descartável ${RUN}`, unit_id: ids.unit })).data.id;
    await call('product_delete', { id: product });

    const unit = (await call('unit_create', { name: `Temp ${RUN}`, abbreviation: `t${RUN}`.slice(0, 20) })).data.id;
    await call('unit_delete', { id: unit });

    const category = (await call('category_create', { name: `Temp ${RUN}`, color_hex: '#000000' })).data.id;
    await call('category_delete', { id: category });

    const storage = (await call('storage_create', { name: `Temp ${RUN}` })).data.id;
    await call('storage_delete', { id: storage });

    const blocked = await callMcpTool(admin, 'unit_delete', { id: ids.unit });
    expect(blocked.ok).toBe(false);
  });

  it('administração: solicitações, usuários, troca e redefinição de senha', async () => {
    const approvedEmail = `cov-${RUN}-a@example.com`;
    const rejectedEmail = `cov-${RUN}-r@example.com`;

    expect((await registerStockApiRepository({ name: `Aprovar ${RUN}`, email: approvedEmail, password: 'cover-pass-1' })).ok).toBe(true);
    expect((await registerStockApiRepository({ name: `Rejeitar ${RUN}`, email: rejectedEmail, password: 'cover-pass-1' })).ok).toBe(true);

    const requests = (await call('registration_requests_list', { per_page: 100 })).data.items;
    const approve = requests.find((request: any) => request.email === approvedEmail);
    const reject = requests.find((request: any) => request.email === rejectedEmail);

    await call('registration_approve', { id: approve.id });
    await call('registration_reject', { id: reject.id });

    const member = await loginStockApiRepository({ email: approvedEmail, password: 'cover-pass-1' });
    expect(member.ok).toBe(true);

    const { client: memberClient, close } = await connectInMemoryClient({ token: member.data.access_token, locale: 'pt-br', isAdmin: false });

    try {
      expect((await memberClient.listTools()).tools.map(tool => tool.name)).not.toContain('users_list');
      await call('password_change', { current_password: 'cover-pass-1', password: 'cover-pass-2' }, memberClient);
    } finally {
      await close();
    }

    const users = (await call('users_list', { search: approvedEmail })).data.items;
    const user = users.find((current: any) => current.email === approvedEmail);

    await call('user_reset_password', { id: user.id, password: 'cover-pass-3' });
    await call('user_delete', { id: user.id });
  });

  it('nenhuma ferramenta ficou sem ser exercitada', () => {
    expect(STOCK_TOOLS.map(tool => tool.name).filter(name => !used.has(name))).toEqual([]);
  });
});
