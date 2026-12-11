import 'server-only';

import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { msg } from '@/libs/api';
import { connectInMemoryClient } from '@/libs/mcp/server';
import type { ToolContext, ToolError } from '@/libs/mcp/types';

export type McpCallOutcome =
  | { ok: true; data: Record<string, any>; summary: string; requestId: string | null }
  | { ok: false; error: ToolError; summary: string };

export async function callMcpTool(client: Client, name: string, args: Record<string, unknown>): Promise<McpCallOutcome> {
  const result = await client.callTool({ name, arguments: args });
  const summary = (result.content as { type: string; text?: string }[] | undefined)?.find(part => part.type === 'text')?.text ?? '';
  const structured = (result.structuredContent ?? {}) as Record<string, any>;
  const requestId = ((result._meta as Record<string, unknown> | undefined)?.requestId as string | null | undefined) ?? null;

  if (result.isError) {
    const error: ToolError = structured.error ?? { code: 'invalid_input', status: 422, message: msg(summary, summary, summary), requestId };

    return { ok: false, error, summary };
  }

  return { ok: true, data: structured, summary, requestId };
}

export async function withMcpClient<T>(ctx: ToolContext, task: (client: Client) => Promise<T>): Promise<T> {
  const { client, close } = await connectInMemoryClient(ctx);

  try {
    return await task(client);
  } finally {
    await close().catch(() => null);
  }
}
