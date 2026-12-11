import 'server-only';

import { z } from 'zod';
import { defineTool, type ToolContext } from '../types';
import { callStockApi, runStockApi } from '../call';
import { listSummary, qty } from '../summary';
import { DEFAULT_PER_PAGE, PACKAGE_STATUSES, idSchema, pageSchema, perPageSchema, quantitySchema } from '../schemas';
import type { FormField } from '@/shared/chat/forms';

type PackageItem = { product_id: number; name: string; is_atomic: boolean; quantity: string; stock_quantity: string; unit: { abbreviation: string }; allocations: { item_id: number | null; code: string; quantity: string }[] };

type Package = { id: number; status: 'pending' | 'delivered'; recipient: string | null; notes: string | null; delivered_at: string | null; created_at: string; created_by: { name: string } | null; items: PackageItem[] };

const packageLine = (pkg: Package) => `#${pkg.id} ${pkg.status === 'pending' ? 'pendente' : 'entregue'} · ${pkg.recipient ?? 'sem destinatário'} · ${pkg.items.map(item => `${item.name} ${qty(item.quantity, item.unit)}`).join(', ')}`;

const packageDetail = (pkg: Package) => {
  const codes = pkg.items.flatMap(item => item.allocations.map(allocation => allocation.code));

  return `Pacote ${packageLine(pkg)}.${codes.length ? ` Separar: ${codes.slice(0, 10).join(', ')}${codes.length > 10 ? '…' : ''}.` : ''}`;
};

async function packageSubject(ctx: ToolContext, id: number) {
  const result = await callStockApi<Package>(ctx, { path: `/delivery-packages/${id}` });

  return result.ok ? `#${result.data.id} · ${result.data.recipient ?? '—'}` : null;
}

const packageItemSchema = z.object({
  product_id: idSchema.describe('Id do produto (use lookup)'),
  quantity: quantitySchema.optional().describe('Quantidade'),
  item_ids: z.array(idSchema).optional().describe('Itens específicos (só atômicos)'),
});

const packageFields: FormField[] = [
  { name: 'recipient', type: 'text', max: 255, span: 12, placeholderKey: 'chat.forms.placeholders.recipient' },
  {
    name: 'items',
    type: 'repeater',
    labelKey: 'chat.forms.labels.packageItems',
    min: 1,
    span: 12,
    messages: { min: 'chat.forms.validation.itemsRequired' },
    fields: [
      { name: 'product_id', type: 'ref', source: 'products', required: true, span: 8, placeholderKey: 'chat.forms.placeholders.product' },
      { name: 'quantity', type: 'decimal', positive: true, required: true, atomicFrom: 'product_id', span: 4, placeholderKey: 'chat.forms.placeholders.quantity', messages: { integer: 'chat.forms.validation.packageInteger', positive: 'chat.forms.validation.packageQuantity', required: 'chat.forms.validation.packageQuantity' } },
      { name: 'allocation', type: 'enum', enumName: 'allocationMode', options: ['fefo', 'manual'], defaultValue: 'fefo', clientOnly: true, span: 12 },
      { name: 'item_ids', type: 'ref', source: 'items', multiple: true, filterBy: { param: 'product_id', field: 'product_id' }, span: 12, placeholderKey: 'chat.forms.placeholders.itemPick' },
    ],
  },
  { name: 'notes', type: 'textarea', max: 10000, span: 12, placeholderKey: 'chat.forms.placeholders.notes', messages: { max: 'chat.forms.validation.notesMax' } },
];

const ownItemIds = (item: PackageItem) => item.allocations.flatMap(allocation => (allocation.item_id === null ? [] : [allocation.item_id]));

export const packagesListTool = defineTool({
  name: 'packages_list',
  description: 'Lista pacotes de entrega (status pending ou delivered).',
  group: 'deliveries',
  interaction: 'auto',
  readOnly: true,
  view: 'packages',
  paginated: true,
  input: {
    status: z.enum(PACKAGE_STATUSES).optional(),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/delivery-packages', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('pacotes', data.items, data.meta, packageLine)),
});

export const packageGetTool = defineTool({
  name: 'package_get',
  description: 'Detalhes de um pacote de entrega com os códigos a separar.',
  group: 'deliveries',
  interaction: 'auto',
  readOnly: true,
  view: 'package',
  input: {
    id: idSchema.describe('Id do pacote'),
  },
  run: (ctx, { id }) => runStockApi<Package>(ctx, { path: `/delivery-packages/${id}` }, packageDetail),
});

export const packageCreateTool = defineTool({
  name: 'package_create',
  description: 'Monta um pacote de entrega reservando estoque (o que vence primeiro, ou os item_ids escolhidos). Informe produtos e quantidades.',
  group: 'deliveries',
  interaction: 'form',
  resultView: 'package',
  input: {
    items: z.array(packageItemSchema).min(1).describe('Linhas: produto e quantidade'),
    recipient: z.string().trim().max(255).nullable().optional().describe('Destinatário'),
    notes: z.string().trim().max(10000).nullable().optional(),
  },
  form: { variant: 'package', fields: packageFields },
  run: (ctx, args) => runStockApi<Package>(ctx, { method: 'POST', path: '/delivery-packages', body: args }, pkg => `Pacote criado: ${packageDetail(pkg)}`),
});

export const packageUpdateTool = defineTool({
  name: 'package_update',
  description: 'Altera um pacote pendente: envie só o que muda (items substitui todas as linhas e refaz a reserva).',
  group: 'deliveries',
  interaction: 'form',
  partial: true,
  resultView: 'package',
  input: {
    id: idSchema.describe('Id do pacote'),
    items: z.array(packageItemSchema).min(1).optional(),
    recipient: z.string().trim().max(255).nullable().optional(),
    notes: z.string().trim().max(10000).nullable().optional(),
  },
  form: { variant: 'package', fields: packageFields },
  subject: (ctx, { id }) => packageSubject(ctx, id),
  // Atômicos abrem em "item a item" com os itens já separados: salvar sem mexer mantém os mesmos itens (o FEFO poderia trocar).
  prefill: async (ctx, { id }) => {
    const result = await callStockApi<Package>(ctx, { path: `/delivery-packages/${id}` });
    if (!result.ok) return null;
    return {
      recipient: result.data.recipient ?? '',
      notes: result.data.notes ?? '',
      items: result.data.items.map(item => ({
        product_id: item.product_id,
        quantity: String(Number(item.quantity)),
        allocation: item.is_atomic ? 'manual' : 'fefo',
        item_ids: item.is_atomic ? ownItemIds(item) : [],
      })),
    };
  },
  formContext: async (ctx, { id }) => {
    const result = await callStockApi<Package>(ctx, { path: `/delivery-packages/${id}` });
    if (!result.ok) return null;
    return {
      context: {
        own_quantities: Object.fromEntries(result.data.items.map(item => [item.product_id, Number(item.quantity)])),
        own_item_ids: result.data.items.flatMap(ownItemIds),
      },
    };
  },
  run: (ctx, { id, ...changes }) => runStockApi<Package>(ctx, { method: 'PATCH', path: `/delivery-packages/${id}`, body: changes }, pkg => `Pacote atualizado: ${packageDetail(pkg)}`),
});

export const packageDeleteTool = defineTool({
  name: 'package_delete',
  description: 'Exclui um pacote pendente e libera a reserva.',
  group: 'deliveries',
  interaction: 'confirm',
  destructive: true,
  input: {
    id: idSchema.describe('Id do pacote'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.packageDelete', labelKey: 'chat.blocks.confirmLabels.undo' },
  subject: (ctx, { id }) => packageSubject(ctx, id),
  run: (ctx, { id }) => runStockApi(ctx, { method: 'DELETE', path: `/delivery-packages/${id}` }, () => `Pacote #${id} excluído e reserva liberada.`, () => ({ id })),
});

export const packageDeliverTool = defineTool({
  name: 'package_deliver',
  description: 'Marca um pacote como entregue: os itens saem do estoque. Irreversível.',
  group: 'deliveries',
  interaction: 'confirm',
  irreversible: true,
  resultView: 'package',
  input: {
    id: idSchema.describe('Id do pacote'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.packageDeliver', labelKey: 'chat.blocks.confirmLabels.deliver', variant: 'deliverPackage' },
  subject: (ctx, { id }) => packageSubject(ctx, id),
  formContext: async (ctx, { id }) => {
    const result = await callStockApi<Package>(ctx, { path: `/delivery-packages/${id}` });

    return result.ok ? { context: { items: result.data.items } } : null;
  },
  run: (ctx, { id }) => runStockApi<Package>(ctx, { method: 'POST', path: `/delivery-packages/${id}/deliver` }, pkg => `Pacote entregue: ${packageLine(pkg)}.`),
});
