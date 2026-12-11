import 'server-only';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { toolsForUser } from './catalog';
import { errorText } from './call';
import { STOCK_GLOSSARY } from './glossary';
import type { StockTool, ToolContext } from './types';

export const MCP_SERVER_INFO = { name: 'white-label-stock', version: '0.1.0' };

const QUICK_PROMPTS: { name: string; description: string; text: string }[] = [
  { name: 'producao_do_dia', description: 'Registrar a produção do dia', text: 'Quero registrar a produção de hoje.' },
  { name: 'fechamento_perdas_mes', description: 'Perdas do mês por motivo', text: 'Quanto perdi este mês, por motivo de baixa?' },
  { name: 'separar_pedido', description: 'Montar um pacote de entrega', text: 'Quero separar um pedido para entrega.' },
  { name: 'conferencia_validade', description: 'Itens vencidos ou a vencer', text: 'O que está vencido ou vence nos próximos 7 dias?' },
];

export function toolMeta(tool: StockTool<any>) {
  return {
    group: tool.group,
    interaction: tool.interaction,
    admin: !!tool.admin,
    sensitive: tool.sensitive ?? [],
    view: tool.view ?? null,
  };
}

export async function executeTool(tool: StockTool<any>, ctx: ToolContext, args: Record<string, unknown>): Promise<CallToolResult> {
  const outcome = await tool.run(ctx, args);

  if (!outcome.ok) {
    return {
      isError: true,
      content: [{ type: 'text', text: errorText(outcome.error, ctx.locale) }],
      structuredContent: { error: outcome.error },
      _meta: { requestId: outcome.error.requestId },
    };
  }

  return {
    content: [{ type: 'text', text: outcome.summary }],
    structuredContent: outcome.data,
    _meta: { requestId: outcome.requestId },
  };
}

export function createStockMcpServer(ctx: ToolContext) {
  const server = new McpServer(MCP_SERVER_INFO, { capabilities: { tools: {}, resources: {}, prompts: {} } });

  for (const tool of toolsForUser(ctx.isAdmin)) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.input,
        annotations: {
          readOnlyHint: !!tool.readOnly,
          destructiveHint: !!tool.destructive,
          idempotentHint: !!tool.readOnly,
        },
        _meta: toolMeta(tool),
      },
      async (args: Record<string, unknown>) => executeTool(tool, ctx, args ?? {}),
    );
  }

  server.registerResource('glossary', 'stock://glossary', { mimeType: 'text/plain', description: 'Glossário do domínio de estoque' }, async uri => ({
    contents: [{ uri: uri.href, text: STOCK_GLOSSARY }],
  }));

  for (const prompt of QUICK_PROMPTS) {
    server.registerPrompt(prompt.name, { description: prompt.description }, () => ({
      messages: [{ role: 'user', content: { type: 'text', text: prompt.text } }],
    }));
  }

  return server;
}

export async function connectInMemoryClient(ctx: ToolContext) {
  const server = createStockMcpServer(ctx);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'white-label-stock-chat', version: MCP_SERVER_INFO.version });

  await server.connect(serverTransport);
  await client.connect(clientTransport);

  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}
