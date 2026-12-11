import 'server-only';

import { z } from 'zod';
import { defineTool } from '../types';
import { runStockApi } from '../call';
import { listSummary, qty, SHOWN_TO_USER } from '../summary';
import { DEFAULT_PER_PAGE, MOVEMENT_TYPES, WRITE_OFF_REASONS, dateSchema, idSchema, pageSchema, perPageSchema, searchSchema } from '../schemas';

const filters = {
  search: searchSchema.describe('Código do item ou nome do produto'),
  type: z.enum(MOVEMENT_TYPES).optional().describe('entry, production, consumption, adjustment, transfer, delivery ou write_off'),
  reason: z.enum(WRITE_OFF_REASONS).optional().describe('Motivo da baixa'),
  product_id: idSchema.optional(),
  storage_id: idSchema.optional(),
  date_from: dateSchema.optional().describe('Desde (AAAA-MM-DD)'),
  date_to: dateSchema.optional().describe('Até (AAAA-MM-DD)'),
};

export const movementsListTool = defineTool({
  name: 'movements_list',
  description: 'Histórico de movimentações do estoque (auditoria), mais recentes primeiro: quem fez, quando, tipo, quantidade e saldo.',
  group: 'audit',
  interaction: 'auto',
  readOnly: true,
  view: 'movements',
  paginated: true,
  input: { ...filters, page: pageSchema, per_page: perPageSchema },
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/stock-movements', query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary('movimentações', data.items, data.meta, (row: any) => `${row.created_at.slice(0, 16)} ${row.type}${row.reason ? `/${row.reason}` : ''} · ${row.item_code ?? ''} ${row.product_name} · ${qty(row.quantity, row.unit_abbreviation)} · ${row.user_name ?? '—'}`)),
});

export const movementsSummaryTool = defineTool({
  name: 'movements_summary',
  description: 'Totais de movimentação por produto, tipo e motivo (sem paginação). Ex.: perdas por vencimento no mês = type=write_off, reason=expired, date_from/date_to.',
  group: 'audit',
  interaction: 'auto',
  readOnly: true,
  view: 'movements_summary',
  input: filters,
  run: (ctx, args) => runStockApi<any>(ctx, { path: '/stock-movements/summary', query: args }, data => {
    const rows = data.items ?? [];

    if (!rows.length) return 'Nenhuma movimentação no filtro.';

    return `${rows.length} totais:\n${rows.slice(0, 8).map((row: any) => `- ${row.product_name} · ${row.type}${row.reason ? `/${row.reason}` : ''} · ${qty(row.quantity, row.unit_abbreviation)} em ${row.movements_count} movimentações`).join('\n')}\n${SHOWN_TO_USER}`;
  }),
});
