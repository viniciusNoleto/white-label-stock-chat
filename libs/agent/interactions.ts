import 'server-only';

import isEqual from 'lodash-es/isEqual';
import { msg } from '@/libs/api';
import { findStockTool } from '@/libs/mcp/catalog';
import type { StockTool, ToolContext, ToolError } from '@/libs/mcp/types';
import { claimPendingBlockRepository, updateBlockRepository, type StoredBlock } from '@/src/resources/conversation/repositories/blocks';
import { insertMessageRepository } from '@/src/resources/conversation/repositories/messages';
import { touchConversationRepository } from '@/src/resources/conversation/repositories/conversations';
import { buildFormPayload, parseToolArgs, stripSensitive, validationMessage } from './blocks';
import { callMcpTool, withMcpClient } from './mcpCall';
import type { FormField } from '@/shared/chat/forms';

export type InteractionAction = 'confirm' | 'submit' | 'cancel' | 'edit' | 'choose';

export type InteractionResult =
  | { ok: true; block: StoredBlock; session?: Record<string, any> | null }
  | { ok: false; status: number; error: ToolError; block?: StoredBlock };

function invalid(message: string): ToolError {
  return { code: 'invalid_input', status: 422, message: msg(message, message, message), requestId: null };
}

function normalizeValue(field: FormField | undefined, value: any): any {
  if (!field) return value;

  if (field.type === 'repeater') {
    const subFields = field.fields.filter(sub => !sub.clientOnly);

    return Array.isArray(value)
      ? value.map(row => Object.fromEntries(subFields.map(sub => [sub.name, normalizeValue(sub, row?.[sub.name])]).filter(([, cell]) => cell !== undefined && cell !== null)))
      : [];
  }

  if (value === '' || value === undefined) return (field.type === 'ref' || field.type === 'date') && field.clearable ? null : undefined;

  if (field.type === 'ref' && field.multiple) return Array.isArray(value) ? value.map(Number) : [];
  if (field.type === 'ref' || field.type === 'integer') return value === null ? null : Number(value);
  if (field.type === 'decimal') return value === null ? undefined : String(value).replace(',', '.');

  return value;
}

function cleanRepeaterRows(rows: any[]) {
  return rows.map(row => Object.fromEntries(Object.entries(row).filter(([key, value]) => !(key === 'item_ids' && Array.isArray(value) && value.length === 0))));
}

function normalizedArg(field: FormField, raw: any) {
  const value = normalizeValue(field, raw);

  return field.type === 'repeater' && Array.isArray(value) ? cleanRepeaterRows(value) : value;
}

export function formValuesToArgs(tool: StockTool<any>, block: StoredBlock, values: Record<string, any>) {
  const fields = (tool.form?.fields ?? []).filter(field => !field.clientOnly);
  const payload = block.payload as Record<string, any>;
  const initial = (payload.initial ?? null) as Record<string, any> | null;
  // Campo travado (ex.: produto da linha de onde a ação saiu) vale o que o bloco propôs, não o que veio do navegador.
  const locked = new Set<string>(payload.locked ?? []);
  const args: Record<string, any> = { ...(block.args as Record<string, any>) };

  for (const field of fields) {
    const value = normalizedArg(field, locked.has(field.name) ? payload.values?.[field.name] : values[field.name]);

    if (value === undefined) continue;
    // Campo limpo vira null, mas z.coerce.number() transforma null em 0: só manda null a quem aceita.
    if (value === null && !tool.input[field.name]?.safeParse(null).success) continue;
    // Edição parcial (PATCH): só o que mudou em relação ao registro atual.
    if (tool.partial && initial && isEqual(normalizedArg(field, initial[field.name]), value)) continue;
    if (field.type === 'repeater' && !tool.partial && Array.isArray(value) && value.length === 0 && field.min === undefined) continue;

    args[field.name] = value;
  }

  return args;
}

async function recordNote(block: StoredBlock, tool: StockTool<any> | undefined, text: string) {
  await insertMessageRepository({ conversation_id: block.conversation_id, role: 'note', content: text, visible: false });
  await touchConversationRepository(block.conversation_id);

  return tool;
}

export async function submitInteraction(ctx: ToolContext, block: StoredBlock, action: InteractionAction, values: Record<string, any> = {}): Promise<InteractionResult> {
  if (block.status !== 'pending') return { ok: false, status: 409, error: invalid('Esta interação já foi concluída.') };

  if (block.kind === 'choice') {
    const option = String(values.option ?? '');
    const options = ((block.payload as Record<string, any>).options ?? []) as string[];

    if (action !== 'choose' || !options.includes(option)) return { ok: false, status: 422, error: invalid('Opção inválida.') };

    return { ok: true, block: await updateBlockRepository(block.id, { status: 'done', payload: { ...block.payload, chosen: option } }) };
  }

  const tool = findStockTool(block.tool);

  if (!tool || (tool.admin && !ctx.isAdmin)) return { ok: false, status: 403, error: invalid('Ação não permitida.') };

  if (action === 'cancel') {
    const updated = await updateBlockRepository(block.id, { status: 'cancelled' });
    await recordNote(block, tool, `[ação pela interface] o usuário cancelou ${tool.name} ${JSON.stringify(stripSensitive(tool, block.args as Record<string, any>))}.`);

    return { ok: true, block: updated };
  }

  if (action === 'edit') {
    if (block.kind !== 'confirm' || !tool.form) return { ok: false, status: 422, error: invalid('Esta confirmação não pode ser editada.') };

    const args = block.args as Record<string, any>;
    const payload = await buildFormPayload(ctx, tool, args, (block.payload as Record<string, any>).subject ?? null);
    const hidden = args.id !== undefined ? { id: args.id } : {};

    return { ok: true, block: await updateBlockRepository(block.id, { args: hidden, payload: { ...payload, values: { ...payload.values, ...Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'id')) } } }) };
  }

  if ((action === 'confirm' && block.kind !== 'confirm') || (action === 'submit' && block.kind !== 'form')) {
    return { ok: false, status: 422, error: invalid('Ação incompatível com o bloco.') };
  }

  const args = action === 'submit' ? formValuesToArgs(tool, block, values) : (block.args as Record<string, any>);

  if (tool.partial && Object.keys(args).filter(key => key !== 'id').length === 0) {
    return { ok: false, status: 422, error: invalid('Nada foi alterado.') };
  }

  const parsed = parseToolArgs(tool, args);

  if (!parsed.success) return { ok: false, status: 422, error: invalid(validationMessage(parsed.error)) };

  if (!await claimPendingBlockRepository(block.id)) return { ok: false, status: 409, error: invalid('Esta interação já foi concluída.') };

  const outcome = await withMcpClient(ctx, client => callMcpTool(client, tool.name, parsed.data));
  const publicArgs = stripSensitive(tool, parsed.data);

  if (!outcome.ok) {
    const failed = await updateBlockRepository(block.id, {
      status: 'pending',
      payload: { ...block.payload, ...(action === 'submit' ? { values } : {}), error: { code: outcome.error.code, message: outcome.error.message, requestId: outcome.error.requestId } },
    });

    await recordNote(block, tool, `[ação pela interface] ${tool.name} ${JSON.stringify(publicArgs)} falhou: ${outcome.summary}`);

    return { ok: false, status: outcome.error.status || 422, error: outcome.error, block: failed };
  }

  const { session, ...data } = outcome.data;
  const safeValues = stripSensitive(tool, values);

  const updated = await updateBlockRepository(block.id, {
    status: 'done',
    args: publicArgs,
    payload: {
      ...block.payload,
      ...(action === 'submit' ? { values: safeValues } : {}),
      error: undefined,
      result: { view: tool.resultView ?? 'success', data: { ...data, summary: outcome.summary } },
    },
  });

  await recordNote(block, tool, `[ação pela interface] ${tool.name} ${JSON.stringify(publicArgs)} → ${outcome.summary}`);

  return { ok: true, block: updated, session: session ?? null };
}
