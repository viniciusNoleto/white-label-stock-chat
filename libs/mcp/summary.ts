import 'server-only';

import type { PaginatedMeta } from '@/shared/types/api';

export const SHOWN_TO_USER = 'A lista completa está sendo exibida ao usuário; não a repita em texto.';

const PREVIEW_ROWS = 5;

export function listSummary<T>(label: string, items: T[] | undefined, meta: PaginatedMeta | undefined, line: (item: T) => string) {
  const rows = items ?? [];
  const total = meta?.total ?? rows.length;
  const pages = meta ? ` (página ${meta.page}/${meta.last_page})` : '';

  if (rows.length === 0) return `Nenhum registro de ${label} encontrado.`;

  const preview = rows.slice(0, PREVIEW_ROWS).map(item => `- ${line(item)}`).join('\n');
  const more = rows.length > PREVIEW_ROWS ? `\n… e mais ${rows.length - PREVIEW_ROWS} nesta página.` : '';

  return `${total} ${label}${pages}:\n${preview}${more}\n${SHOWN_TO_USER}`;
}

export function qty(quantity: string | null | undefined, unit?: { abbreviation?: string } | string | null) {
  const value = quantity === null || quantity === undefined ? '0' : String(Number(quantity));
  const abbreviation = typeof unit === 'string' ? unit : unit?.abbreviation;

  return abbreviation ? `${value} ${abbreviation}` : value;
}
