import 'server-only';

import { z } from 'zod';
import { defineTool, type ToolContext } from '../types';
import { callStockApi, runStockApi } from '../call';
import { listSummary, qty } from '../summary';
import { DEFAULT_PER_PAGE, SKU_PATTERN, idSchema, pageSchema, perPageSchema, quantitySchema, searchSchema } from '../schemas';
import type { FormField } from '@/shared/chat/forms';

type Product = {
  id: number;
  name: string;
  sku: string | null;
  is_atomic: boolean;
  shelf_life_days: number | null;
  stock_quantity: string;
  reserved_quantity: string;
  expired_quantity: string;
  items_count: number;
  unit: { id: number; name: string; abbreviation: string };
  categories?: { id: number; name: string }[];
  components?: { id: number; name: string; is_atomic: boolean; unit?: { abbreviation: string }; quantity_required: string; stock_quantity: string; reserved_quantity: string; expired_quantity: string }[];
};

const productLine = (product: Product) => `#${product.id} ${product.name}${product.sku ? ` (${product.sku})` : ''} · ${product.is_atomic ? 'atômico' : 'granel'} · estoque ${qty(product.stock_quantity, product.unit)} (reservado ${qty(product.reserved_quantity, product.unit)}, vencido ${qty(product.expired_quantity, product.unit)})`;

type StockAmounts = { stock_quantity: string; reserved_quantity: string; expired_quantity: string };

// Livre = estoque − reservado − vencido: a produção nunca consome o que está separado em pacote ou vencido.
const freeStock = (amounts: StockAmounts) => Math.max(0, Number(amounts.stock_quantity) - Number(amounts.reserved_quantity) - Number(amounts.expired_quantity));

const producibleSummary = (product: Product) => {
  const limits = (product.components ?? []).map(component => ({ name: component.name, max: freeStock(component) / Number(component.quantity_required) }));
  const bottleneck = limits.reduce((lowest, current) => (current.max < lowest.max ? current : lowest));
  const max = product.is_atomic ? Math.floor(bottleneck.max + 1e-9) : Math.floor(bottleneck.max * 10_000) / 10_000;

  return ` Com o estoque livre dos componentes dá para produzir ${qty(String(max), product.unit)} (limitado por ${bottleneck.name}); isso é diferente do estoque pronto do produto.`;
};

const round4 = (value: number) => Number(value.toFixed(4));

// Falta = necessário para o alvo − livre: o modelo pequeno não faz essa subtração sozinho.
const shortageSummary = (product: Product, target: number) => {
  const shortages = (product.components ?? [])
    .map(component => ({ component, missing: round4(Number(component.quantity_required) * target - freeStock(component)) }))
    .filter(({ missing }) => missing > 0);

  if (!shortages.length) return ` Para produzir ${target}, o estoque livre já basta: não falta comprar nada.`;

  return ` Para produzir ${target}, falta comprar (já descontado o estoque livre): ${shortages.map(({ component, missing }) => `${component.name}: ${qty(String(missing), component.unit)}`).join(', ')}. Os demais componentes já bastam.`;
};

const productDetail = (product: Product, target?: number) => {
  const recipe = product.components?.length
    ? ` Receita por unidade (componente: necessário / livre em estoque): ${product.components.map(component => `${component.name}: ${qty(component.quantity_required, component.unit)} / ${qty(String(round4(freeStock(component))), component.unit)}`).join(', ')}.${producibleSummary(product)}${target ? shortageSummary(product, target) : ''}`
    : ' Sem receita.';
  const categories = product.categories?.length ? ` Categorias: ${product.categories.map(category => category.name).join(', ')}.` : '';

  return `Produto ${productLine(product)}. Validade ${product.shelf_life_days ?? '—'} dias.${categories}${recipe}`;
};

async function productSubject(ctx: ToolContext, id: number) {
  const result = await callStockApi<Product>(ctx, { path: `/products/${id}` });

  return result.ok ? `${result.data.name}${result.data.sku ? ` (${result.data.sku})` : ''}` : null;
}

const componentSchema = z.object({
  id: idSchema.describe('Id do produto componente (use lookup)'),
  quantity_required: quantitySchema.describe('Quantidade do componente por unidade'),
});

const productFields: FormField[] = [
  { name: 'name', type: 'text', required: true, max: 255, span: 8, placeholderKey: 'chat.forms.placeholders.productName' },
  { name: 'sku', type: 'text', max: 40, pattern: SKU_PATTERN, span: 4, placeholderKey: 'chat.forms.placeholders.sku', messages: { pattern: 'chat.forms.validation.sku' } },
  {
    name: 'is_atomic',
    type: 'switch',
    defaultValue: true,
    span: 12,
    lockedDescriptionKey: 'chat.forms.descriptions.modeLocked',
    segmented: { onKey: 'chat.forms.labels.atomic', offKey: 'chat.forms.labels.bulk', onDescriptionKey: 'chat.forms.descriptions.atomicMode', offDescriptionKey: 'chat.forms.descriptions.bulkMode' },
  },
  { name: 'unit_id', type: 'ref', source: 'units', required: true, span: 6, placeholderKey: 'chat.forms.placeholders.unit' },
  { name: 'shelf_life_days', type: 'integer', min: 1, max: 36500, span: 6, placeholderKey: 'chat.forms.placeholders.shelfLife', descriptionKey: 'chat.forms.descriptions.shelfLife', messages: { integer: 'chat.forms.validation.shelfLife', min: 'chat.forms.validation.shelfLife' } },
  { name: 'category_ids', type: 'ref', source: 'categories', multiple: true, span: 12, placeholderKey: 'chat.forms.placeholders.categories' },
  {
    name: 'components',
    type: 'repeater',
    span: 12,
    descriptionKey: 'chat.forms.descriptions.components',
    fields: [
      { name: 'id', type: 'ref', source: 'products', required: true, span: 8, labelKey: 'fields.product_id', placeholderKey: 'chat.forms.placeholders.product' },
      { name: 'quantity_required', type: 'decimal', positive: true, required: true, atomicFrom: 'id', span: 4, placeholderKey: 'chat.forms.placeholders.quantity', messages: { integer: 'chat.forms.validation.componentInteger', positive: 'chat.forms.validation.componentQuantity', required: 'chat.forms.validation.componentQuantity' } },
    ],
  },
];

export const productsListTool = defineTool({
  name: 'products_list',
  description: 'Lista produtos (nome ou SKU) com estoque, reservado, vencido e quantidade de itens.',
  group: 'products',
  interaction: 'auto',
  readOnly: true,
  view: 'products',
  paginated: true,
  input: {
    search: searchSchema.describe('Nome ou SKU'),
    page: pageSchema,
    per_page: perPageSchema,
  },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/products', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('produtos', data.items, data.meta, productLine)),
});

export const productGetTool = defineTool({
  name: 'product_get',
  description: 'Detalhes de um produto: estoque, categorias e receita com o estoque de cada componente. Com target_quantity, diz quanto falta comprar de cada componente para produzir essa quantidade.',
  group: 'products',
  interaction: 'auto',
  readOnly: true,
  view: 'product',
  input: {
    id: idSchema.describe('Id do produto (use lookup)'),
    target_quantity: quantitySchema.optional().describe('Quantidade que o usuário quer produzir; use para "o que falta comprar para fazer N"'),
  },
  run: (ctx, { id, target_quantity }) => runStockApi<Product>(ctx, { path: `/products/${id}` }, product => productDetail(product, target_quantity ? Number(target_quantity) : undefined)),
});

export const productCreateTool = defineTool({
  name: 'product_create',
  description: 'Cadastra um produto. is_atomic=true: cada unidade é um item com código; false: granel (kg, litro). components é a receita.',
  group: 'products',
  interaction: 'form',
  resultView: 'product',
  input: {
    name: z.string().trim().min(1).max(255).describe('Nome do produto'),
    sku: z.string().trim().max(40).regex(new RegExp(SKU_PATTERN, 'u')).nullable().optional(),
    unit_id: idSchema.describe('Id da unidade (use lookup)'),
    is_atomic: z.boolean().optional(),
    shelf_life_days: z.coerce.number().int().min(1).max(36500).nullable().optional().describe('Validade em dias'),
    category_ids: z.array(idSchema).optional(),
    components: z.array(componentSchema).optional().describe('Receita'),
  },
  form: { variant: 'product', fields: productFields },
  run: (ctx, args) => runStockApi<Product>(ctx, { method: 'POST', path: '/products', body: { is_atomic: true, category_ids: [], components: [], ...args } }, product => `Produto criado: ${productDetail(product)}`),
});

export const productUpdateTool = defineTool({
  name: 'product_update',
  description: 'Altera um produto: envie só os campos que mudam. category_ids e components substituem a lista inteira.',
  group: 'products',
  interaction: 'form',
  partial: true,
  resultView: 'product',
  input: {
    id: idSchema.describe('Id do produto (use lookup)'),
    name: z.string().trim().min(1).max(255).optional(),
    sku: z.string().trim().max(40).regex(new RegExp(SKU_PATTERN, 'u')).nullable().optional(),
    unit_id: idSchema.optional(),
    is_atomic: z.boolean().optional(),
    shelf_life_days: z.coerce.number().int().min(1).max(36500).nullable().optional(),
    category_ids: z.array(idSchema).optional(),
    components: z.array(componentSchema).optional(),
  },
  form: { variant: 'product', fields: productFields },
  subject: (ctx, { id }) => productSubject(ctx, id),
  formContext: async (ctx, { id }) => {
    const result = await callStockApi<Product>(ctx, { path: `/products/${id}` });

    // Com itens no estoque a API recusa trocar atômico ↔ granel.
    return result.ok ? { context: { product_id: id }, locked: result.data.items_count > 0 ? ['is_atomic'] : [] } : null;
  },
  prefill: async (ctx, { id }) => {
    const result = await callStockApi<Product>(ctx, { path: `/products/${id}` });

    if (!result.ok) return null;

    const product = result.data;

    return {
      name: product.name,
      sku: product.sku,
      unit_id: product.unit.id,
      is_atomic: product.is_atomic,
      shelf_life_days: product.shelf_life_days,
      category_ids: (product.categories ?? []).map(category => category.id),
      components: (product.components ?? []).map(component => ({ id: component.id, quantity_required: String(Number(component.quantity_required)) })),
    };
  },
  run: (ctx, { id, ...changes }) => runStockApi<Product>(ctx, { method: 'PATCH', path: `/products/${id}`, body: changes }, product => `Produto atualizado: ${productDetail(product)}`),
});

export const productDeleteTool = defineTool({
  name: 'product_delete',
  description: 'Exclui um produto (recusado se tiver itens em estoque, estiver numa receita ou num pacote).',
  group: 'products',
  interaction: 'confirm',
  destructive: true,
  irreversible: true,
  input: {
    id: idSchema.describe('Id do produto (use lookup)'),
  },
  confirm: { messageKey: 'chat.blocks.confirmMessages.productDelete', labelKey: 'chat.blocks.confirmLabels.delete' },
  subject: (ctx, { id }) => productSubject(ctx, id),
  run: (ctx, { id }) => runStockApi(ctx, { method: 'DELETE', path: `/products/${id}` }, () => `Produto #${id} excluído.`, () => ({ id })),
});
