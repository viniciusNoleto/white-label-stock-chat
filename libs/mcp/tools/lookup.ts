import 'server-only';

import { z } from 'zod';
import { defineTool, type ToolContext } from '../types';
import { callStockApi } from '../call';

export const LOOKUP_KINDS = ['unit', 'category', 'storage', 'product', 'item', 'package', 'user'] as const;

type Candidate = { id: number; name: string; label: string };

const LOOKUP_PATHS: Record<(typeof LOOKUP_KINDS)[number], string> = {
  unit: '/units',
  category: '/item-categories',
  storage: '/storages',
  product: '/products',
  item: '/items',
  package: '/delivery-packages',
  user: '/users',
};

function candidateLabel(kind: (typeof LOOKUP_KINDS)[number], record: any): string {
  if (kind === 'unit') return `${record.name} (${record.abbreviation})`;
  if (kind === 'product') return `${record.name}${record.sku ? ` (${record.sku})` : ''} · ${record.is_atomic ? 'atômico' : 'granel'} · ${record.unit.abbreviation}`;
  if (kind === 'item') return `${record.code} · ${record.product.name} · vence ${record.expires_at ?? '—'}`;
  if (kind === 'package') return `#${record.id} ${record.recipient ?? '—'} · ${record.status}`;
  if (kind === 'user') return `${record.name} (${record.email})`;

  return record.name;
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export async function lookupCandidates(ctx: ToolContext, kind: (typeof LOOKUP_KINDS)[number], query: string) {
  const isPackage = kind === 'package';
  const result = await callStockApi<any>(ctx, {
    path: LOOKUP_PATHS[kind],
    query: isPackage ? { status: 'pending', per_page: 100 } : { search: query, per_page: 10 },
  });

  if (!result.ok) return result;

  let records: any[] = result.data.items ?? [];

  if (isPackage && query) records = records.filter(record => normalize(`${record.id} ${record.recipient ?? ''}`).includes(normalize(query)));

  // A busca da API é por trecho: sem resultado, tenta palavra por palavra (ex.: "bolos de cenoura" → "cenoura").
  if (!records.length && !isPackage && query.includes(' ')) {
    for (const word of query.split(/\s+/).filter(part => part.length >= 4).sort((a, b) => b.length - a.length)) {
      const retry = await callStockApi<any>(ctx, { path: LOOKUP_PATHS[kind], query: { search: word.replace(/s$/i, ''), per_page: 10 } });

      if (retry.ok && retry.data.items?.length) {
        records = retry.data.items;
        break;
      }
    }
  }

  const candidates: Candidate[] = records.slice(0, 10).map(record => ({ id: record.id, name: record.name ?? record.code ?? String(record.id), label: candidateLabel(kind, record) }));

  return { ok: true as const, candidates, requestId: result.requestId };
}

export const lookupTool = defineTool({
  name: 'lookup',
  description: 'Encontra o id de um registro pelo nome/código antes de usar outra ferramenta. kind: unit, category, storage, product, item, package ou user.',
  group: 'lookup',
  interaction: 'auto',
  readOnly: true,
  view: 'lookup',
  input: {
    kind: z.enum(LOOKUP_KINDS),
    query: z.string().trim().max(255).default('').describe('Nome, SKU, código ou destinatário'),
  },
  run: async (ctx, { kind, query }) => {
    if (kind === 'user' && !ctx.isAdmin) {
      return { ok: true, data: { kind, query, candidates: [] }, summary: 'Busca de usuários é só para administradores.', requestId: null };
    }

    const result = await lookupCandidates(ctx, kind, query);

    if (!result.ok) return result;

    const { candidates } = result;
    const summary = candidates.length
      ? `Candidatos (${kind}): ${candidates.map(candidate => `id ${candidate.id} = ${candidate.label}`).join('; ')}`
      : `Nenhum ${kind} encontrado para "${query}".`;

    return { ok: true, data: { kind, query, candidates }, summary, requestId: result.requestId };
  },
});
