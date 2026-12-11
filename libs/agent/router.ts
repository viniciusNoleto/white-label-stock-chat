import 'server-only';

import type { ToolGroup } from '@/libs/mcp/types';

const GROUP_KEYWORDS: Record<Exclude<ToolGroup, 'lookup'>, string[]> = {
  dashboard: ['painel', 'dashboard', 'resumo', 'visao geral', 'como esta', 'como foi', 'como vai', 'panel', 'overview', 'resumen', 'como va', 'how is', 'how are', 'indicador', 'kpi', 'reposic', 'restock', 'reabastec', 'cobertura'],
  stock: ['estoque', 'stock', 'item', 'itens', 'lote', 'vence', 'vencid', 'validade', 'expir', 'produzi', 'fiz ', 'fizemos', 'chegou', 'chegaram', 'entrada', 'producao', 'produc', 'baixa', 'ajust', 'mover', 'move ', 'mova', 'transfer', 'freezer', 'vitrine', 'inventario', 'quantidade', 'sobrou', 'caduc', 'inventory', 'batch', 'lot ', 'tira ', 'tirar', 'soma', 'acrescent', 'repor', 'recebi', 'recebemos', 'comprei', 'compramos', 'compre ', 'bought', 'purchased', 'existencia', 'made ', 'produced', 'received', 'write off', 'write-off', 'dar de baja', 'hice', 'llegaron'],
  products: ['produto', 'product', 'producto', 'receita', 'recipe', 'receta', 'sku', 'componente', 'ingrediente', 'materia', 'material', 'insumo', 'composic', 'atomico', 'granel', 'bulk', 'comprar', 'compra ', 'falta', 'buy', 'purchase'],
  units: ['unidade', 'unidad', 'unit', 'medida', 'abreviac', 'abbreviation'],
  categories: ['categoria', 'category', 'etiqueta', 'cor ', 'color'],
  storages: ['armazen', 'storage', 'almacen', 'local', 'prateleira', 'deposito', 'geladeira', 'camara', 'shelf', 'freezer', 'vitrine'],
  deliveries: ['pacote', 'entrega', 'entregue', 'entreguei', 'pedido', 'separa', 'destinat', 'cliente', 'package', 'deliver', 'paquete', 'envio', 'reserva', 'picking', 'order'],
  audit: ['moviment', 'historico', 'quem ', 'auditoria', 'perd', 'relatorio', 'movement', 'history', 'who ', 'loss', 'movimiento', 'reporte', 'report', 'mexeu', 'alterou', 'quando'],
  account: ['senha', 'password', 'contrasena', 'minha conta', 'quem sou', 'perfil', 'profile', 'meus dados', 'mi cuenta', 'my account'],
  admin: ['usuario', 'user', 'acesso', 'cadastro pendente', 'pedido de acesso', 'pedidos de acesso', 'aprova', 'rejeit', 'recus', 'admin', 'solicita', 'remove o acesso', 'esqueceu a senha', 'registration', 'registro'],
};

export const DEFAULT_GROUPS: ToolGroup[] = ['dashboard', 'stock', 'products'];

export function normalizeText(text: string) {
  return ` ${text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()} `;
}

export function routeToolGroups(message: string, previous: ToolGroup[], isAdmin: boolean): ToolGroup[] {
  const text = normalizeText(message);

  const matched = (Object.keys(GROUP_KEYWORDS) as (keyof typeof GROUP_KEYWORDS)[])
    .filter(group => GROUP_KEYWORDS[group].some(keyword => text.includes(keyword)))
    .filter(group => group !== 'admin' || isAdmin);

  if (!matched.length) return previous.length ? previous : DEFAULT_GROUPS;

  // Pedido curto de continuação ("e o de ontem?") herda o contexto do turno anterior.
  const groups = new Set<ToolGroup>(matched);
  if (text.trim().split(/\s+/).length <= 6) previous.forEach(group => groups.add(group));

  // Produção e entrada citam produtos, que só existem pelo grupo de produtos.
  if (groups.has('stock') || groups.has('deliveries')) groups.add('products');

  return [...groups];
}

const CREATE_VERBS = [' cria', ' criar ', ' cadastr', ' registr', ' adicion', ' incluir ', ' novo ', ' nova ', ' crear ', ' crea ', ' nuevo ', ' nueva ', ' agreg', ' create ', ' add ', ' new '];

const CREATE_TARGETS: [string, string[]][] = [
  ['stock_entry', ['entrada', 'compra', 'purchase']],
  ['items_create', ['producao', 'produccion', 'production', 'lote', 'batch']],
  ['package_create', ['pacote', 'entrega', 'paquete', 'package', 'delivery']],
  ['product_create', ['produto', 'producto', 'product']],
  ['unit_create', ['unidade de medida', 'unidad de medida', 'unit of measure', ' unidade ', ' unidad ', ' unit ']],
  ['category_create', ['categoria', 'category']],
  ['storage_create', ['armazenamento', 'almacen', 'storage', 'freezer', 'geladeira', 'prateleira', 'estoque fisico']],
];

// Rede de segurança para modelos pequenos: pedido explícito de cadastro sem dados que o modelo respondeu só em texto.
export function detectCreateIntent(message: string): string | null {
  const text = normalizeText(message);

  if (text.includes('?') || !CREATE_VERBS.some(verb => text.includes(verb))) return null;

  return CREATE_TARGETS.find(([, words]) => words.some(word => text.includes(word)))?.[0] ?? null;
}

const PURCHASE_VERBS = [' comprei', ' compramos', ' compre ', ' recebi ', ' recebemos', ' bought', ' purchased', ' recibi ', ' recibimos'];

// Compra declarada ("comprei 2 kg de X") vira entrada direto: com o histórico de outro assunto, o modelo pequeno se perde.
export function detectPurchase(message: string) {
  const text = normalizeText(message);

  return !text.includes('?') && PURCHASE_VERBS.some(verb => text.includes(verb));
}
