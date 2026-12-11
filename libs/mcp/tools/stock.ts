import 'server-only';

import { z } from 'zod';
import { defineTool } from '../types';
import { callStockApi, runStockApi } from '../call';
import { listSummary, qty } from '../summary';
import { lookupCandidates } from './lookup';
import {
  ADJUST_MODES,
  DEFAULT_PER_PAGE,
  EXPIRATION_FILTERS,
  MAX_ITEMS_BATCH,
  WRITE_OFF_REASONS,
  dateSchema,
  idSchema,
  nonNegativeQuantitySchema,
  pageSchema,
  perPageSchema,
  quantitySchema,
  searchSchema,
} from '../schemas';

type Item = { id: number; code: string; quantity: string; reserved_quantity: string; produced_at: string; expires_at: string | null; product: { id: number; name: string; is_atomic: boolean; unit: { abbreviation: string } }; storage: { id: number; name: string } | null };

const itemLine = (item: Item) => `#${item.id} ${item.code} · ${item.product.name} · ${qty(item.quantity, item.product.unit)} · vence ${item.expires_at ?? '—'}${item.storage ? ` · ${item.storage.name}` : ''}`;

async function itemContext(ctx: Parameters<typeof callStockApi>[0], id: number) {
  const result = await callStockApi<Item>(ctx, { path: `/items/${id}` });

  return result.ok ? { context: { code: result.data.code, quantity: result.data.quantity, unit: result.data.product.unit.abbreviation, is_atomic: result.data.product.is_atomic } } : null;
}

async function itemSubject(ctx: Parameters<typeof callStockApi>[0], id: number) {
  const result = await callStockApi<Item>(ctx, { path: `/items/${id}` });

  return result.ok ? `${result.data.code} · ${result.data.product.name} (${qty(result.data.quantity, result.data.product.unit)})` : null;
}

export const stockListTool = defineTool({
  name: 'stock_list',
  description: 'Visão de operação do estoque: produtos com quantidade, reservado, vencido, próxima validade e armazenamentos. Filtra por nome/SKU, armazenamento e data de validade.',
  group: 'stock',
  interaction: 'auto',
  readOnly: true,
  view: 'stock',
  paginated: true,
  input: {
    search: searchSchema.describe('Nome ou SKU do produto'),
    storage_id: idSchema.optional().describe('Id do armazenamento (use lookup)'),
    expires_at: dateSchema.optional().describe('Só itens que vencem até esta data'),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/stock', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('linhas de estoque', data.items, data.meta, (row: any) => {
    const name = row.product?.name ?? row.item?.product?.name;
    const unit = row.product?.unit ?? row.item?.product?.unit;

    return `${name} · ${qty(row.quantity, unit)} (reservado ${qty(row.reserved_quantity, unit)}, vencido ${qty(row.expired_quantity, unit)}) · próxima validade ${row.next_expires_at ?? '—'}`;
  })),
});

export const itemsListTool = defineTool({
  name: 'items_list',
  description: 'Lista itens/lotes do estoque, os que vencem primeiro antes. Filtra por código, produto, armazenamento e validade (expired = vencidos, expiring = vencem em 7 dias, valid).',
  group: 'stock',
  interaction: 'auto',
  readOnly: true,
  view: 'items',
  paginated: true,
  input: {
    search: searchSchema.describe('Código do item, ex.: BOLO-0003'),
    product_id: idSchema.optional().describe('Id do produto (use lookup)'),
    storage_id: idSchema.optional().describe('Id do armazenamento (use lookup)'),
    expiration: z.enum(EXPIRATION_FILTERS).optional(),
    expires_at: dateSchema.optional().describe('Vencendo até esta data'),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/items', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('itens', data.items, data.meta, itemLine)),
});

export const itemGetTool = defineTool({
  name: 'item_get',
  description: 'Detalhes de um item/lote pelo id.',
  group: 'stock',
  interaction: 'auto',
  readOnly: true,
  view: 'item',
  input: {
    id: idSchema.describe('Id do item'),
  },
  run: (ctx, { id }) => runStockApi<Item>(ctx, { path: `/items/${id}` }, item => `Item ${itemLine(item)}, reservado ${qty(item.reserved_quantity, item.product.unit)}, produzido em ${item.produced_at}.`),
});

export const itemsCreateTool = defineTool({
  name: 'items_create',
  description: 'Registra entrada ou produção de um produto no estoque. Produto atômico gera N itens com código próprio; granel gera um lote. Com receita, a produção consome os componentes do estoque por padrão (consume_components=false só se o usuário pedir para não consumir).',
  group: 'stock',
  interaction: 'form',
  resultView: 'items',
  input: {
    product_id: idSchema.describe('Id do produto (use lookup)'),
    quantity: quantitySchema.optional().describe('Quantidade, ex.: "8" ou "2.5"'),
    produced_at: dateSchema.optional().describe('Data de produção/entrada (padrão hoje, nunca no futuro)'),
    storage_id: idSchema.optional().describe('Id do armazenamento (use lookup)'),
    consume_components: z.boolean().optional().describe('true para consumir a receita'),
  },
  form: {
    variant: 'createItems',
    submitKey: 'chat.forms.submit.createItems',
    submitIcon: 'lucide:package-plus',
    fields: [
      { name: 'product_id', type: 'ref', source: 'products', required: true, span: 12, placeholderKey: 'chat.forms.placeholders.product', lockedDescriptionKey: 'chat.forms.descriptions.productLocked' },
      { name: 'quantity', type: 'decimal', positive: true, required: true, defaultValue: 1, atomicFrom: 'product_id', atomicMax: MAX_ITEMS_BATCH, span: 6, messages: { integer: 'chat.forms.validation.atomicInteger' } },
      { name: 'produced_at', type: 'date', required: true, defaultToday: true, max: 'today', span: 6 },
      { name: 'storage_id', type: 'ref', source: 'storages', clearable: true, span: 12, placeholderKey: 'chat.forms.placeholders.storage' },
      { name: 'consume_components', type: 'switch', defaultValue: true, span: 12, descriptionKey: 'chat.forms.descriptions.consume' },
    ],
  },
  run: (ctx, args) => runStockApi<{ items: Item[] }>(ctx, { method: 'POST', path: '/items', body: args }, data => `Criados ${data.items.length} registro(s): ${data.items.slice(0, 5).map(item => item.code).join(', ')}.`),
});

const entryLineSchema = z.object({
  product: z.string().trim().max(255).optional().describe('Nome do produto como o usuário disse'),
  product_id: idSchema.optional().describe('Id do produto, se já souber'),
  quantity: quantitySchema.describe('Só o número, na unidade do produto, ex.: "10" para 10 kg'),
  storage_id: idSchema.optional().describe('Armazenamento deste produto (use lookup)'),
});

const normalizeName = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// O modelo manda os nomes; o servidor escolhe o produto: nome igual, depois o que começa com o termo, depois o nome mais curto.
async function resolveProduct(ctx: Parameters<typeof callStockApi>[0], name: string) {
  const result = await lookupCandidates(ctx, 'product', name);

  if (!result.ok || !result.candidates.length) return undefined;

  const query = normalizeName(name);
  const rank = (candidate: { name: string }) => {
    const current = normalizeName(candidate.name);

    return (current === query ? 0 : current.startsWith(query) ? 1 : 2) * 10_000 + current.length;
  };

  return [...result.candidates].sort((a, b) => rank(a) - rank(b))[0].id;
}

export const stockEntryTool = defineTool({
  name: 'stock_entry',
  description: 'Registra a ENTRADA (compra, recebimento) de um ou vários produtos de uma vez, sem consumir receita. Use para "comprei", "chegou", "recebi". Mande todos os produtos numa única chamada, pelo nome (não precisa de lookup).',
  group: 'stock',
  interaction: 'form',
  resultView: 'items',
  input: {
    items: z.array(entryLineSchema).max(50).optional().describe('Um elemento por produto comprado'),
    produced_at: dateSchema.optional().describe('Data da entrada (padrão hoje, nunca no futuro)'),
    storage_id: idSchema.optional().describe('Armazenamento de todos os produtos, se for o mesmo (use lookup)'),
  },
  resolve: async (ctx, { storage_id, ...args }) => {
    if (!Array.isArray(args.items)) return { ...args, ...(storage_id ? { storage_id } : {}) };

    const items = await Promise.all(args.items.map(async (line: Record<string, any>) => {
      const { product, ...rest } = line ?? {};
      const productId = rest.product_id ?? (typeof product === 'string' && product.trim() ? await resolveProduct(ctx, product) : undefined);

      return { ...rest, ...(productId ? { product_id: productId } : {}), ...(!rest.storage_id && storage_id ? { storage_id } : {}) };
    }));

    return { ...args, items };
  },
  form: {
    submitKey: 'chat.forms.submit.stockEntry',
    submitIcon: 'lucide:package-plus',
    fields: [
      {
        name: 'items',
        type: 'repeater',
        min: 1,
        span: 12,
        fields: [
          { name: 'product_id', type: 'ref', source: 'products', required: true, span: 12, placeholderKey: 'chat.forms.placeholders.product' },
          { name: 'quantity', type: 'decimal', positive: true, required: true, atomicFrom: 'product_id', atomicMax: MAX_ITEMS_BATCH, span: 4, placeholderKey: 'chat.forms.placeholders.quantity', messages: { integer: 'chat.forms.validation.atomicInteger' } },
          { name: 'storage_id', type: 'ref', source: 'storages', clearable: true, span: 8, placeholderKey: 'chat.forms.placeholders.storage' },
        ],
      },
      { name: 'produced_at', type: 'date', required: true, defaultToday: true, max: 'today', span: 6, labelKey: 'fields.entry_date' },
    ],
  },
  run: async (ctx, { items = [], ...common }) => {
    const created: Item[] = [];
    let requestId: string | null = null;

    for (const [index, line] of items.entries()) {
      const result = await callStockApi<{ items: Item[] }>(ctx, { method: 'POST', path: '/items', body: { ...common, product_id: line.product_id, quantity: line.quantity, storage_id: line.storage_id ?? common.storage_id, consume_components: false } });

      if (!result.ok) {
        if (!created.length) return { ok: false, error: result.error };

        // Linhas anteriores já gravaram: reenviar o formulário duplicaria a entrada.
        const pending = items.length - index;

        return { ok: true, data: { items: created }, summary: `Registradas ${index} de ${items.length} entradas; parou na linha ${index + 1} (${result.error.message['pt-br']}). Faltam ${pending}: registre-as de novo.`, requestId };
      }

      created.push(...result.data.items);
      requestId = result.requestId;
    }

    return { ok: true, data: { items: created }, summary: `Entrada registrada: ${created.map(item => `${item.code} (${item.product.name}, ${qty(item.quantity, item.product.unit)})`).slice(0, 10).join(', ')}${created.length > 10 ? ` e mais ${created.length - 10}` : ''}.`, requestId };
  },
});

export const itemUpdateTool = defineTool({
  name: 'item_update',
  description: 'Corrige datas (produced_at, expires_at) ou move um item para outro armazenamento (storage_id; null desvincula).',
  group: 'stock',
  interaction: 'confirm',
  partial: true,
  resultView: 'item',
  input: {
    id: idSchema.describe('Id do item'),
    produced_at: dateSchema.optional(),
    expires_at: dateSchema.nullable().optional(),
    storage_id: idSchema.nullable().optional().describe('Novo armazenamento (use lookup)'),
  },
  form: {
    variant: 'updateItem',
    fields: [
      { name: 'produced_at', type: 'date', required: true, max: 'today', span: 12, descriptionKey: 'chat.forms.descriptions.producedAtUpdate' },
      { name: 'expires_at', type: 'date', clearable: true, minField: 'produced_at', span: 12, descriptionKey: 'chat.forms.descriptions.expiresAt', messages: { minDate: 'chat.forms.validation.expiresBeforeProduced' } },
      { name: 'storage_id', type: 'ref', source: 'storages', clearable: true, span: 12, placeholderKey: 'chat.forms.placeholders.storage' },
    ],
  },
  subject: (ctx, { id }) => itemSubject(ctx, id),
  formContext: (ctx, { id }) => itemContext(ctx, id),
  prefill: async (ctx, { id }) => {
    const result = await callStockApi<Item>(ctx, { path: `/items/${id}` });

    return result.ok ? { produced_at: result.data.produced_at, expires_at: result.data.expires_at, storage_id: result.data.storage?.id ?? null } : null;
  },
  describe: ({ produced_at, expires_at, storage_id }) => [
    ...(produced_at !== undefined ? [{ field: 'produced_at', value: produced_at }] : []),
    ...(expires_at !== undefined ? [{ field: 'expires_at', value: expires_at }] : []),
    ...(storage_id !== undefined ? [{ field: 'storage_id', value: storage_id }] : []),
  ],
  run: (ctx, { id, ...changes }) => runStockApi<Item>(ctx, { method: 'PATCH', path: `/items/${id}`, body: changes }, item => `Item atualizado: ${itemLine(item)}.`),
});

export const itemAdjustQuantityTool = defineTool({
  name: 'item_adjust_quantity',
  description: 'Ajusta a quantidade de um lote a granel: add soma, subtract tira, set substitui pelo valor informado.',
  group: 'stock',
  interaction: 'confirm',
  resultView: 'item',
  input: {
    id: idSchema.describe('Id do item/lote'),
    mode: z.enum(ADJUST_MODES).describe('add, subtract ou set'),
    quantity: nonNegativeQuantitySchema.describe('Quantidade, ex.: "2" (zero só com set)'),
  },
  form: {
    variant: 'adjustQuantity',
    fields: [
      { name: 'mode', type: 'enum', enumName: 'adjustMode', options: [...ADJUST_MODES], required: true, defaultValue: 'add', span: 12 },
      { name: 'quantity', type: 'decimal', min: 0, required: true, span: 12, placeholderKey: 'chat.forms.placeholders.amount', messages: { min: 'chat.forms.validation.nonNegative' } },
    ],
  },
  subject: (ctx, { id }) => itemSubject(ctx, id),
  formContext: (ctx, { id }) => itemContext(ctx, id),
  describe: ({ mode, quantity }) => [
    { field: 'mode', value: mode, enumName: 'adjustMode' },
    { field: 'quantity', value: quantity },
  ],
  run: (ctx, { id, mode, quantity }) => {
    const field = mode === 'add' ? 'quantity_add' : mode === 'subtract' ? 'quantity_subtract' : 'quantity';

    return runStockApi<Item>(ctx, { method: 'PATCH', path: `/items/${id}`, body: { [field]: quantity } }, item => `Quantidade ajustada: ${itemLine(item)}.`);
  },
});

export const itemWriteOffTool = defineTool({
  name: 'item_write_off',
  description: 'Dá baixa (remove do estoque) em um item/lote com motivo: expired (vencido), damaged (avariado), lost (perdido) ou other.',
  group: 'stock',
  interaction: 'confirm',
  destructive: true,
  irreversible: true,
  input: {
    id: idSchema.describe('Id do item'),
    reason: z.enum(WRITE_OFF_REASONS).describe('expired, damaged, lost ou other'),
  },
  form: {
    fields: [
      { name: 'reason', type: 'enum', enumName: 'writeOffReason', options: [...WRITE_OFF_REASONS], required: true, span: 12 },
    ],
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.itemWriteOff', labelKey: 'chat.blocks.confirmLabels.writeOff' },
  subject: (ctx, { id }) => itemSubject(ctx, id),
  describe: ({ reason }) => [{ field: 'reason', value: reason, enumName: 'writeOffReason' }],
  run: (ctx, { id, reason }) => runStockApi(ctx, { method: 'DELETE', path: `/items/${id}`, body: { reason } }, () => `Baixa registrada no item #${id} (motivo ${reason}).`, () => ({ id, reason })),
});
