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

// Confirmação só com argumentos completos; faltando algo, o mesmo pedido vira formulário.
export async function proposeWrite(ctx: ToolContext, conversationId: string, tool: StockTool<any>, rawArgs: Record<string, any>) {
  const { values: args, changed } = await dropUnknownReferences(ctx, tool.form?.fields, knownArgs(tool, rawArgs));
  const parsed = parseToolArgs(tool, args);
  const id = typeof args.id === 'number' || typeof args.id === 'string' ? Number(args.id) : null;
  const subject = id && tool.subject ? await tool.subject(ctx, { id }).catch(() => null) : null;

  if (tool.interaction === 'confirm' && parsed.success && !changed) {
    const payload: ConfirmPayload & { subject: string | null } = {
      lines: tool.describe?.(parsed.data) ?? [],
      subject,
      irreversible: !!tool.irreversible,
      destructive: !!tool.destructive,
      editable: !!tool.form,
    };

    return insertBlockRepository({ conversation_id: conversationId, kind: 'confirm', tool: tool.name, status: 'pending', args: parsed.data, payload });
  }

  if (!tool.form) return null;

  return createFormBlock(ctx, conversationId, tool, parsed.success ? parsed.data : args, subject);
}

export async function buildFormPayload(ctx: ToolContext, tool: StockTool<any>, args: Record<string, any>, subject: string | null) {
  const initial = tool.partial && args.id && tool.prefill ? await tool.prefill(ctx, { id: args.id }).catch(() => null) : null;
  const proposed = Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'id'));
  const values = { ...(initial ?? {}), ...proposed };

  const payload: FormPayload & { subject: string | null } = {
    form: tool.form!,
    values,
    initial: initial ?? undefined,
    irreversible: !!tool.irreversible,
    subject,
  };

  return payload;
}

export async function createFormBlock(ctx: ToolContext, conversationId: string, tool: StockTool<any>, args: Record<string, any>, subject: string | null) {
  const payload = await buildFormPayload(ctx, tool, args, subject);
  const hidden = args.id !== undefined ? { id: Number(args.id) } : {};

  return insertBlockRepository({ conversation_id: conversationId, kind: 'form', tool: tool.name, status: 'pending', args: hidden, payload });
}
