import 'server-only';

import { z } from 'zod';
import { defineTool, type StockTool, type ToolContext, type ToolGroup } from '../types';
import { callStockApi, runStockApi } from '../call';
import { listSummary } from '../summary';
import { COLOR_PATTERN, DEFAULT_PER_PAGE, idSchema, pageSchema, perPageSchema, searchSchema } from '../schemas';
import type { ViewKind } from '@/shared/chat/blocks';
import type { FormField } from '@/shared/chat/forms';
import { DEFAULT_COLOR_SWATCHES, PRIMARY_COLOR } from '@/shared/constants/colors';

type RegistryRecord = { id: number; name: string; abbreviation?: string; color_hex?: string; description?: string | null };

type RegistryConfig = {
  group: ToolGroup;
  path: string;
  singular: string;
  plural: string;
  label: string;
  labelPlural: string;
  listView: ViewKind;
  recordView: ViewKind;
  fields: FormField[];
  createShape: z.ZodRawShape;
  updateShape: z.ZodRawShape;
  line: (record: RegistryRecord) => string;
  deleteMessageKey: string;
  prefill: (record: RegistryRecord) => Record<string, any>;
};

async function recordSubject(ctx: ToolContext, path: string, id: number) {
  const result = await callStockApi<RegistryRecord>(ctx, { path: `${path}/${id}` });

  return result.ok ? result.data.name : null;
}

function registryTools(config: RegistryConfig): StockTool<any>[] {
  return [
    defineTool({
      name: `${config.plural}_list`,
      description: `Lista ${config.labelPlural} (busca por nome).`,
      group: config.group,
      interaction: 'auto',
      readOnly: true,
      view: config.listView,
      paginated: true,
      input: {
        search: searchSchema.describe('Parte do nome'),
        page: pageSchema,
        per_page: perPageSchema,
      },
      run: (ctx, args) => runStockApi<any>(ctx, { path: config.path, query: { per_page: DEFAULT_PER_PAGE, ...args } }, data => listSummary(config.labelPlural, data.items, data.meta, config.line)),
    }),
    defineTool({
      name: `${config.singular}_get`,
      description: `Detalhes de ${config.label} pelo id.`,
      group: config.group,
      interaction: 'auto',
      readOnly: true,
      view: config.recordView,
      input: {
        id: idSchema,
      },
      run: (ctx, { id }) => runStockApi<RegistryRecord>(ctx, { path: `${config.path}/${id}` }, config.line),
    }),
    defineTool({
      name: `${config.singular}_create`,
      description: `Cadastra ${config.label}.`,
      group: config.group,
      interaction: 'form',
      resultView: config.recordView,
      input: config.createShape,
      form: { fields: config.fields },
      run: (ctx, args) => runStockApi<RegistryRecord>(ctx, { method: 'POST', path: config.path, body: args }, record => `Criado: ${config.line(record)}.`),
    }),
    defineTool({
      name: `${config.singular}_update`,
      description: `Altera ${config.label}: envie só os campos que mudam.`,
      group: config.group,
      interaction: 'form',
      partial: true,
      resultView: config.recordView,
      input: { id: idSchema, ...config.updateShape },
      form: { fields: config.fields },
      subject: (ctx, { id }) => recordSubject(ctx, config.path, id),
      prefill: async (ctx, { id }) => {
        const result = await callStockApi<RegistryRecord>(ctx, { path: `${config.path}/${id}` });

        return result.ok ? config.prefill(result.data) : null;
      },
      run: (ctx, { id, ...changes }) => runStockApi<RegistryRecord>(ctx, { method: 'PATCH', path: `${config.path}/${id}`, body: changes }, record => `Atualizado: ${config.line(record)}.`),
    }),
    defineTool({
      name: `${config.singular}_delete`,
      description: `Exclui ${config.label} (recusado se estiver em uso).`,
      group: config.group,
      interaction: 'confirm',
      destructive: true,
      irreversible: true,
      input: {
        id: idSchema,
      },
      confirm: { messageKey: config.deleteMessageKey, labelKey: 'chat.blocks.confirmLabels.delete' },
      subject: (ctx, { id }) => recordSubject(ctx, config.path, id),
      run: (ctx, { id }) => runStockApi(ctx, { method: 'DELETE', path: `${config.path}/${id}` }, () => `Excluído #${id}.`, () => ({ id })),
    }),
  ];
}

const name = z.string().trim().min(1).max(100);

export const unitTools = registryTools({
  group: 'units',
  path: '/units',
  singular: 'unit',
  plural: 'units',
  label: 'uma unidade de medida',
  labelPlural: 'unidades de medida',
  listView: 'units',
  recordView: 'unit',
  fields: [
    { name: 'name', type: 'text', required: true, max: 100, span: 12, placeholderKey: 'chat.forms.placeholders.name' },
    { name: 'abbreviation', type: 'text', required: true, max: 20, span: 12, placeholderKey: 'chat.forms.placeholders.abbreviation' },
  ],
  deleteMessageKey: 'chat.blocks.confirmMessages.unitDelete',
  createShape: { name: name.describe('Nome, ex.: Quilograma'), abbreviation: z.string().trim().min(1).max(20).describe('Abreviação, ex.: kg') },
  updateShape: { name: name.optional(), abbreviation: z.string().trim().min(1).max(20).optional() },
  line: record => `#${record.id} ${record.name} (${record.abbreviation})`,
  prefill: record => ({ name: record.name, abbreviation: record.abbreviation }),
});

export const categoryTools = registryTools({
  group: 'categories',
  path: '/item-categories',
  singular: 'category',
  plural: 'categories',
  label: 'uma categoria',
  labelPlural: 'categorias',
  listView: 'categories',
  recordView: 'category',
  fields: [
    { name: 'name', type: 'text', required: true, max: 100, span: 12, placeholderKey: 'chat.forms.placeholders.name' },
    { name: 'color_hex', type: 'color', required: true, defaultValue: PRIMARY_COLOR, swatches: DEFAULT_COLOR_SWATCHES, span: 12, placeholderKey: 'chat.forms.placeholders.colorHex' },
  ],
  deleteMessageKey: 'chat.blocks.confirmMessages.categoryDelete',
  createShape: { name: name.describe('Nome da categoria'), color_hex: z.string().regex(new RegExp(COLOR_PATTERN)).describe('Cor #RRGGBB, ex.: #2563EB') },
  updateShape: { name: name.optional(), color_hex: z.string().regex(new RegExp(COLOR_PATTERN)).optional() },
  line: record => `#${record.id} ${record.name} (${record.color_hex})`,
  prefill: record => ({ name: record.name, color_hex: record.color_hex }),
});

export const storageTools = registryTools({
  group: 'storages',
  path: '/storages',
  singular: 'storage',
  plural: 'storages',
  label: 'um armazenamento (local físico)',
  labelPlural: 'armazenamentos',
  listView: 'storages',
  recordView: 'storage',
  fields: [
    { name: 'name', type: 'text', required: true, max: 100, span: 12, placeholderKey: 'chat.forms.placeholders.name' },
    { name: 'description', type: 'textarea', span: 12, placeholderKey: 'chat.forms.placeholders.storageDescription' },
  ],
  deleteMessageKey: 'chat.blocks.confirmMessages.storageDelete',
  createShape: { name: name.describe('Nome, ex.: Freezer 2'), description: z.string().trim().nullable().optional() },
  updateShape: { name: name.optional(), description: z.string().trim().nullable().optional() },
  line: record => `#${record.id} ${record.name}${record.description ? ` — ${record.description}` : ''}`,
  prefill: record => ({ name: record.name, description: record.description ?? '' }),
});
