import 'server-only';

import { z } from 'zod';
import { findStockTool } from '@/libs/mcp/catalog';
import type { StockTool, ToolContext, ToolError } from '@/libs/mcp/types';
import { insertBlockRepository, type StoredBlock } from '@/src/resources/conversation/repositories/blocks';
import type { IBlock } from '@/src/resources/block/models/Block';
import type { ConfirmPayload, FormPayload, ViewPayload } from '@/shared/chat/blocks';
import { dropUnknownReferences } from './optionSources';

export function toBlockDto(row: StoredBlock): IBlock {
  const tool = findStockTool(row.tool);
  const payload = row.payload as Record<string, any>;

  return {
    id: row.id,
    kind: row.kind,
    tool: row.tool,
    status: row.status,
    interaction: tool?.interaction,
    subject: payload.subject ?? null,
    args: stripSensitive(tool, row.args as Record<string, any>),
    payload,
    created_at: row.created_at.toISOString(),
  };
}

export function stripSensitive(tool: StockTool<any> | undefined, args: Record<string, any>) {
  const sensitive = new Set(tool?.sensitive ?? []);

  return Object.fromEntries(Object.entries(args ?? {}).filter(([key]) => !sensitive.has(key)));
}

export function knownArgs(tool: StockTool<any>, args: Record<string, any>) {
  const keys = new Set(Object.keys(tool.input));

  return Object.fromEntries(Object.entries(stripSensitive(tool, args)).filter(([key, value]) => keys.has(key) && value !== undefined));
}

export function parseToolArgs(tool: StockTool<any>, args: Record<string, any>) {
  return z.object(tool.input).strict().safeParse(args);
}

export function validationMessage(error: z.ZodError) {
  return error.issues.map(issue => `${issue.path.join('.') || 'argumentos'}: ${issue.message}`).join('; ');
}

export async function createViewBlock(conversationId: string, tool: StockTool<any>, args: Record<string, any>, data: Record<string, any>) {
  const payload: ViewPayload = { view: tool.view!, data, paginated: !!tool.paginated };

  return insertBlockRepository({ conversation_id: conversationId, kind: 'view', tool: tool.name, status: 'done', args, payload });
}

export async function createErrorBlock(conversationId: string, toolName: string, args: Record<string, any>, error: ToolError) {
  return insertBlockRepository({
    conversation_id: conversationId,
    kind: 'error',
    tool: toolName,
    status: 'failed',
    args,
    payload: { error: { code: error.code, message: error.message, requestId: error.requestId } },
  });
}

export async function createChoiceBlock(conversationId: string, question: string, options: string[]) {
  return insertBlockRepository({ conversation_id: conversationId, kind: 'choice', tool: 'ui_ask_choice', status: 'pending', args: {}, payload: { question, options } });
}

async function loadFormContext(ctx: ToolContext, tool: StockTool<any>, args: Record<string, any>) {
  return tool.formContext ? await tool.formContext(ctx, args).catch(() => null) : null;
}

// Confirmação só com argumentos completos; faltando algo (ou edição parcial sem nenhuma mudança), o mesmo pedido vira formulário.
export async function proposeWrite(ctx: ToolContext, conversationId: string, tool: StockTool<any>, rawArgs: Record<string, any>, { locked = [] }: { locked?: string[] } = {}) {
  const known = knownArgs(tool, rawArgs);
  const resolved = tool.resolve ? await tool.resolve(ctx, known).catch(() => known) : known;
  const { values: args, changed } = await dropUnknownReferences(ctx, tool.form?.fields, resolved);
  const parsed = parseToolArgs(tool, args);
  const id = typeof args.id === 'number' || typeof args.id === 'string' ? Number(args.id) : null;
  const subject = id && tool.subject ? await tool.subject(ctx, { id }).catch(() => null) : null;
  const emptyEdit = !!tool.partial && Object.keys(args).every(key => key === 'id');

  if (tool.interaction === 'confirm' && parsed.success && !changed && !(emptyEdit && tool.form)) {
    const formContext = tool.confirm?.variant ? await loadFormContext(ctx, tool, parsed.data) : null;

    const payload: ConfirmPayload & { subject: string | null } = {
      lines: tool.describe?.(parsed.data) ?? [],
      subject,
      messageKey: tool.confirm?.messageKey,
      confirmLabelKey: tool.confirm?.labelKey,
      variant: tool.confirm?.variant,
      context: formContext?.context,
      irreversible: !!tool.irreversible,
      destructive: !!tool.destructive,
      editable: !!tool.form,
    };

    return insertBlockRepository({ conversation_id: conversationId, kind: 'confirm', tool: tool.name, status: 'pending', args: parsed.data, payload });
  }

  if (!tool.form) return null;

  return createFormBlock(ctx, conversationId, tool, parsed.success ? parsed.data : args, subject, locked);
}

export async function buildFormPayload(ctx: ToolContext, tool: StockTool<any>, args: Record<string, any>, subject: string | null, locked: string[] = []) {
  const [initial, formContext] = await Promise.all([
    tool.partial && args.id && tool.prefill ? tool.prefill(ctx, { id: args.id }).catch(() => null) : null,
    loadFormContext(ctx, tool, args),
  ]);
  const proposed = Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'id'));
  const values = { ...(initial ?? {}), ...proposed };
  const lockedFields = [...new Set([...locked, ...(formContext?.locked ?? [])])];

  const payload: FormPayload & { subject: string | null } = {
    form: tool.form!,
    values,
    initial: initial ?? undefined,
    context: formContext?.context,
    locked: lockedFields.length ? lockedFields : undefined,
    irreversible: !!tool.irreversible,
    subject,
  };

  return payload;
}

export async function createFormBlock(ctx: ToolContext, conversationId: string, tool: StockTool<any>, args: Record<string, any>, subject: string | null, locked: string[] = []) {
  const payload = await buildFormPayload(ctx, tool, args, subject, locked);
  const hidden = args.id !== undefined ? { id: Number(args.id) } : {};

  return insertBlockRepository({ conversation_id: conversationId, kind: 'form', tool: tool.name, status: 'pending', args: hidden, payload });
}
