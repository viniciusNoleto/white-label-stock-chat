import 'server-only';

import { callStockApi } from '@/libs/mcp/call';
import type { ToolContext } from '@/libs/mcp/types';
import type { FormField, OptionSource } from '@/shared/chat/forms';

export type SourceConfig = { path: string; admin?: boolean; showable: boolean; label: (record: any) => string; query?: (url: URL) => Record<string, string | undefined> };

export const OPTION_SOURCES: Record<OptionSource, SourceConfig> = {
  units: { path: '/units', showable: true, label: record => `${record.name} (${record.abbreviation})` },
  categories: { path: '/item-categories', showable: true, label: record => record.name },
  storages: { path: '/storages', showable: true, label: record => record.name },
  products: { path: '/products', showable: true, label: record => `${record.name}${record.sku ? ` · ${record.sku}` : ''} (${record.unit.abbreviation})` },
  items: {
    path: '/items',
    showable: true,
    label: record => `${record.code} · ${record.product.name} · ${record.expires_at ?? '—'}`,
    query: (url) => {
      const productId = url.searchParams.get('product_id');

      return productId ? { product_id: productId, expiration: 'valid', per_page: '100' } : { expiration: 'valid' };
    },
  },
  users: { path: '/users', admin: true, showable: false, label: record => `${record.name} (${record.email})` },
};

type Exists = (source: OptionSource, id: number) => Promise<boolean>;

function existsChecker(ctx: ToolContext): Exists {
  const cache = new Map<string, Promise<boolean>>();

  return (source, id) => {
    const key = `${source}:${id}`;

    if (!cache.has(key)) cache.set(key, callStockApi(ctx, { path: `${OPTION_SOURCES[source].path}/${id}` }).then(result => result.ok));

    return cache.get(key)!;
  };
}

async function cleanValue(field: FormField, value: any, exists: Exists): Promise<any> {
  if (value === undefined || value === null) return value;

  if (field.type === 'ref') {
    if (field.multiple) {
      const ids = (Array.isArray(value) ? value : [value]).map(Number);
      const checks = await Promise.all(ids.map(id => (Number.isInteger(id) && id > 0 ? exists(field.source, id) : false)));

      return ids.filter((_, index) => checks[index]);
    }

    const id = Number(value);

    return Number.isInteger(id) && id > 0 && await exists(field.source, id) ? value : undefined;
  }

  if (field.type === 'repeater' && Array.isArray(value)) {
    const rows = await Promise.all(value.map(row => cleanValues(field.fields, row ?? {}, exists)));

    // Some só a linha com id inventado; sem id nenhum, fica para o usuário escolher no formulário.
    return rows.filter((row, index) => field.fields.every(sub => sub.type !== 'ref' || !sub.required || row[sub.name] !== undefined || value[index]?.[sub.name] === undefined));
  }

  return value;
}

async function cleanValues(fields: FormField[], values: Record<string, any>, exists: Exists) {
  const cleaned: Record<string, any> = { ...values };

  for (const field of fields) {
    if (!(field.name in values)) continue;

    const value = await cleanValue(field, values[field.name], exists);

    if (value === undefined) delete cleaned[field.name];
    else cleaned[field.name] = value;
  }

  return cleaned;
}

// O modelo às vezes inventa ids: referências que a API não reconhece são descartadas antes de mostrar ao usuário.
export async function dropUnknownReferences(ctx: ToolContext, fields: FormField[] | undefined, values: Record<string, any>) {
  if (!fields?.length) return { values, changed: false };

  const cleaned = await cleanValues(fields, values, existsChecker(ctx));

  return { values: cleaned, changed: JSON.stringify(cleaned) !== JSON.stringify(values) };
}
