import 'server-only';

import { z } from 'zod';
import { defineTool } from '../types';
import { runStockApi } from '../call';
import { qty } from '../summary';

const PERIODS = [7, 30, 90];

export const dashboardGetTool = defineTool({
  name: 'dashboard_get',
  description: 'Painel do estoque: totais, entregas pendentes, perdas, atividade, reposição e alertas de validade num período de 7, 30 ou 90 dias.',
  group: 'dashboard',
  interaction: 'auto',
  readOnly: true,
  view: 'dashboard',
  input: {
    period: z.coerce.number().int().refine(value => PERIODS.includes(value), 'Use 7, 30 ou 90').optional().describe('Dias: 7, 30 ou 90'),
  },
  run: (ctx, { period }) => runStockApi<any>(ctx, { path: '/dashboard', query: { period: period ?? 7 } }, data => {
    const { stock, deliveries, losses, restock, expiration_alerts: alerts } = data;

    const lines = [
      `Período: ${data.period.from} a ${data.period.to} (${data.period.days} dias).`,
      `Estoque: ${stock.products_in_stock}/${stock.products_count} produtos com estoque, ${stock.items_count} itens, ${stock.expired_items_count} vencidos, ${stock.expiring_items_count} a vencer em 7 dias, ${stock.out_of_stock_count} sem estoque livre com saída.`,
      `Entregas: ${deliveries.pending_count} pendentes (${deliveries.pending_with_expired_items_count} com item vencido), ${deliveries.delivered_count} entregues (antes: ${deliveries.delivered_previous_count}).`,
      `Perdas: ${losses.movements_count} baixas (antes: ${losses.previous_movements_count}).`,
    ];

    if (restock.length) lines.push(`Reposição urgente: ${restock.slice(0, 3).map((row: any) => `${row.product_name} (${Number(row.coverage_days).toFixed(1)} dias)`).join(', ')}.`);
    if (alerts.length) lines.push(`Validade: ${alerts.slice(0, 3).map((row: any) => `${row.product_name} (${qty(row.expired_quantity, row.unit_abbreviation)} vencido)`).join(', ')}.`);

    lines.push('O painel completo está sendo exibido ao usuário.');

    return lines.join('\n');
  }),
});
