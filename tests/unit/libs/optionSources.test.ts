// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropUnknownReferences } from '@/libs/agent/optionSources';
import { findStockTool } from '@/libs/mcp/catalog';

const EXISTING = new Set(['/api/units/2', '/api/products/10']);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ids inventados pelo modelo', () => {
  it('descarta referências que a API não encontra, inclusive dentro da receita', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const found = EXISTING.has(new URL(url).pathname);

      return new Response(JSON.stringify({ success: found, message: { 'pt-br': '', 'es-mx': '', 'en-us': '' }, data: found ? { id: 1 } : null }), { status: found ? 200 : 404 });
    }));

    const fields = findStockTool('product_create')!.form!.fields;
    const result = await dropUnknownReferences({ token: 't', locale: 'pt-br', isAdmin: false }, fields, {
      name: 'Bolo',
      unit_id: 3,
      category_ids: [5],
      components: [{ id: 10, quantity_required: '1' }, { id: 99, quantity_required: '2' }],
    });

    expect(result.changed).toBe(true);
    expect(result.values).toEqual({ name: 'Bolo', category_ids: [], components: [{ id: 10, quantity_required: '1' }] });
  });

  it('não muda nada quando os ids existem', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, message: {}, data: {} }), { status: 200 })));

    const result = await dropUnknownReferences({ token: 't', locale: 'pt-br', isAdmin: false }, findStockTool('unit_create')!.form!.fields, { name: 'kg' });

    expect(result).toEqual({ values: { name: 'kg' }, changed: false });
  });
});
