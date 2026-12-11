import 'server-only';

import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { readLlmEnv, readStockApiEnv } from '@/libs/env';
import { findStockTool, toolsInGroups } from '@/libs/mcp/catalog';
import type { ToolContext, ToolGroup } from '@/libs/mcp/types';
import { insertMessageRepository, listRecentMessagesRepository, type StoredMessage } from '@/src/resources/conversation/repositories/messages';
import { touchConversationRepository } from '@/src/resources/conversation/repositories/conversations';
import type { IAuthUser } from '@/src/resources/auth/models/AuthUser';
import { BRAND_NAME } from '@/shared/constants/brand';
import type { ApiMessage } from '@/shared/types/api';
import { chatCompletion, LlmUnavailableError, type LlmMessage, type LlmTool, type LlmToolCall } from './llm';
import { DEFAULT_GROUPS, detectCreateIntent, detectPurchase, routeToolGroups } from './router';
import { buildSystemPrompt, businessToday } from './prompt';
import { withInferenceSlot } from './queue';
import { callMcpTool, withMcpClient } from './mcpCall';
import { createChoiceBlock, createErrorBlock, createViewBlock, knownArgs, parseToolArgs, proposeWrite, toBlockDto, validationMessage } from './blocks';
import type { IBlock } from '@/src/resources/block/models/Block';

export type TurnEvent =
  | { type: 'queued'; position: number }
  | { type: 'status'; status: 'thinking' | 'tool'; tool?: string }
  | { type: 'token'; text: string }
  | { type: 'message'; message: { id: number; seq: number; role: 'assistant'; content: string; created_at: string } }
  | { type: 'block'; block: IBlock }
  | { type: 'done' }
  | { type: 'error'; message: ApiMessage };

const HISTORY_LIMIT = 40;
const MAX_REPAIRS = 2;

export const ASK_CHOICE_TOOL: LlmTool = {
  type: 'function',
  function: {
    name: 'ui_ask_choice',
    description: 'Pergunta ao usuário qual opção ele quer quando há ambiguidade (ex.: dois produtos parecidos). A escolha volta como a próxima mensagem.',
    parameters: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        options: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 8 },
      },
      required: ['question', 'options'],
      additionalProperties: false,
    },
  },
};

export const LLM_UNAVAILABLE: ApiMessage = {
  'pt-br': 'O modelo local não respondeu. Confira se o servidor de IA está no ar e tente de novo.',
  'es-mx': 'El modelo local no respondió. Verifica que el servidor de IA esté en línea e inténtalo de nuevo.',
  'en-us': 'The local model did not answer. Check that the AI server is running and try again.',
};

export const EMPTY_ANSWER: ApiMessage = {
  'pt-br': 'Não consegui entender o pedido. Pode reformular com mais detalhes?',
  'es-mx': 'No logré entender la solicitud. ¿Puedes reformularla con más detalles?',
  'en-us': 'I could not understand the request. Could you rephrase it with more detail?',
};

export function toLlmHistory(rows: StoredMessage[]): LlmMessage[] {
  const history: LlmMessage[] = [];
  const answered = new Set(rows.filter(row => row.role === 'tool').map(row => row.tool_call_id));

  for (const row of rows) {
    if (row.role === 'user') history.push({ role: 'user', content: row.content });

    if (row.role === 'note') history.push({ role: 'user', content: row.content });

    if (row.role === 'assistant') {
      const calls = (row.tool_calls ?? []).filter(call => answered.has(call.id));

      history.push(calls.length
        ? { role: 'assistant', content: row.content, tool_calls: calls.map(call => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.arguments } })) }
        : { role: 'assistant', content: row.content });
    }

    if (row.role === 'tool' && row.tool_call_id) history.push({ role: 'tool', content: row.content, tool_call_id: row.tool_call_id });
  }

  // O corte do histórico pode deixar resultados de tool sem a chamada que os originou.
  while (history.length && (history[0].role === 'tool' || history[0].role === 'assistant')) history.shift();

  return history.filter((message, index) => message.role !== 'tool' || history.slice(0, index).some(previous => previous.role === 'assistant' && previous.tool_calls?.some(call => call.id === message.tool_call_id)));
}

export async function listModelTools(client: Client, allowed: Set<string>): Promise<LlmTool[]> {
  const { tools } = await client.listTools();

  return tools
    .filter(tool => allowed.has(tool.name))
    .map(tool => {
      const sensitive = new Set(((tool._meta as Record<string, unknown> | undefined)?.sensitive as string[] | undefined) ?? []);
      const schema = structuredClone(tool.inputSchema) as Record<string, any>;

      for (const key of sensitive) delete schema.properties?.[key];
      if (Array.isArray(schema.required)) schema.required = schema.required.filter((key: string) => !sensitive.has(key));
      delete schema.$schema;

      return { type: 'function' as const, function: { name: tool.name, description: tool.description ?? '', parameters: schema } };
    });
}

function parseArguments(raw: string): Record<string, any> | null {
  if (!raw.trim()) return {};

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

type RunTurnInput = {
  ctx: ToolContext;
  user: IAuthUser;
  conversationId: string;
  previousGroups: ToolGroup[];
  text: string;
  emit: (event: TurnEvent) => void;
  signal?: AbortSignal;
};

export async function runAgentTurn({ ctx, user, conversationId, previousGroups, text, emit, signal }: RunTurnInput) {
  const llmEnv = readLlmEnv();
  const groups = routeToolGroups(text, previousGroups, ctx.isAdmin);
  // Compra declarada: o modelo só extrai os itens, sem o histórico, que o prende ao assunto anterior.
  const purchase = detectPurchase(text);
  const allowed = new Set(purchase ? ['stock_entry'] : toolsInGroups(groups, ctx.isAdmin).map(tool => tool.name));

  await insertMessageRepository({ conversation_id: conversationId, role: 'user', content: text });
  await touchConversationRepository(conversationId, { tool_groups: groups.join(',') });

  const system = buildSystemPrompt({ user, locale: ctx.locale, today: businessToday(readStockApiEnv().businessTimezone), brand: BRAND_NAME, noThink: llmEnv.noThink });

  await withMcpClient(ctx, async client => {
    let tools = [...await listModelTools(client, allowed), ASK_CHOICE_TOOL];
    let repairs = 0;
    let widened = false;
    let shownBlock = false;
    const showBlock = (block: Parameters<typeof toBlockDto>[0]) => {
      shownBlock = true;
      emit({ type: 'block', block: toBlockDto(block) });
    };
    const proposed = new Set<string>();

    for (let step = 0; step < llmEnv.maxSteps; step += 1) {
      const history: LlmMessage[] = purchase && step === 0
        ? [{ role: 'user', content: text }]
        : toLlmHistory(await listRecentMessagesRepository(conversationId, HISTORY_LIMIT));

      emit({ type: 'status', status: 'thinking' });

      const result = await withInferenceSlot(
        () => chatCompletion({ messages: [{ role: 'system', content: system }, ...history], tools, onText: token => emit({ type: 'token', text: token }), signal, env: llmEnv }),
        position => emit({ type: 'queued', position }),
      );

      const fallback = step === 0 && !result.toolCalls.length ? (purchase ? 'stock_entry' : detectCreateIntent(text)) : null;

      if (fallback) {
        allowed.add(fallback);
        result.toolCalls = [{ id: `intent_${Date.now()}`, name: fallback, arguments: '{}' }];
        result.content = '';
      }

      const toolCalls: LlmToolCall[] = result.toolCalls;

      // Resposta vazia costuma ser roteamento sem a ferramenta certa: tenta uma vez com os grupos padrão.
      if (!result.content && !toolCalls.length && !shownBlock) {
        if (widened) {
          emit({ type: 'error', message: EMPTY_ANSWER });
          return;
        }

        widened = true;
        toolsInGroups(DEFAULT_GROUPS, ctx.isAdmin).forEach(tool => allowed.add(tool.name));
        tools = [...await listModelTools(client, allowed), ASK_CHOICE_TOOL];
        continue;
      }

      const assistant = await insertMessageRepository({
        conversation_id: conversationId,
        role: 'assistant',
        content: result.content,
        tool_calls: toolCalls.length ? toolCalls : null,
        visible: !!result.content,
      });

      if (result.content) {
        emit({ type: 'message', message: { id: assistant.id, seq: assistant.seq, role: 'assistant', content: result.content, created_at: assistant.created_at.toISOString() } });
      }

      if (!toolCalls.length) return;

      let waitingUser = false;
      let needsRepair = false;

      for (const call of toolCalls) {
        const reply = (content: string) => insertMessageRepository({ conversation_id: conversationId, role: 'tool', content, tool_call_id: call.id, visible: false });
        const rawArgs = parseArguments(call.arguments);

        if (!rawArgs) {
          needsRepair = true;
          await reply('Erro: os argumentos não são um JSON válido. Corrija e chame de novo.');
          continue;
        }

        if (call.name === 'ui_ask_choice') {
          const options = Array.isArray(rawArgs.options) ? rawArgs.options.map(String).slice(0, 8) : [];
          const block = await createChoiceBlock(conversationId, String(rawArgs.question ?? ''), options);

          showBlock(block);
          await reply('Pergunta exibida; a resposta virá na próxima mensagem do usuário.');
          waitingUser = true;
          continue;
        }

        const tool = findStockTool(call.name);

        if (!tool || !allowed.has(tool.name)) {
          needsRepair = true;
          await reply(`Erro: a ferramenta ${call.name} não está disponível neste turno.`);
          continue;
        }

        emit({ type: 'status', status: 'tool', tool: tool.name });

        if (tool.interaction !== 'auto') {
          const args = knownArgs(tool, rawArgs);
          const proposal = `${tool.name}:${JSON.stringify(args)}`;

          // Repetir a mesma proposta é sinal de que o pedido acabou.
          if (proposed.has(proposal)) {
            await reply('Esse formulário já está na tela.');
            waitingUser = true;
            continue;
          }

          if ('id' in tool.input && (args.id === undefined || args.id === null)) {
            needsRepair = true;
            await reply('Erro: falta o id. Use lookup para encontrá-lo e chame de novo.');
            continue;
          }

          const block = await proposeWrite(ctx, conversationId, tool, args);

          if (!block) {
            needsRepair = true;
            await reply(`Erro: ${validationMessage(parseToolArgs(tool, args).error!)}`);
            continue;
          }

          proposed.add(proposal);
          showBlock(block);
          await reply(`${block.kind === 'confirm'
            ? 'Confirmação exibida ao usuário; a ação só acontece quando ele confirmar.'
            : 'Formulário exibido ao usuário para revisar e enviar.'} Se o pedido tiver outros itens ainda sem formulário, chame a ferramenta para o próximo agora; senão, termine sem repetir os dados.`);
          // O formulário da rede de segurança ou da compra (todos os itens numa chamada) já é a resposta inteira.
          if (call.id.startsWith('intent_') || purchase) waitingUser = true;
          continue;
        }

        const parsed = parseToolArgs(tool, knownArgs(tool, rawArgs));

        if (!parsed.success) {
          needsRepair = true;
          await reply(`Erro de argumentos: ${validationMessage(parsed.error)}. Corrija e chame de novo.`);
          continue;
        }

        const outcome = await callMcpTool(client, tool.name, parsed.data);

        if (!outcome.ok) {
          // "Não encontrado" o modelo resolve sozinho (lookup); o resto o usuário precisa ver.
          if (outcome.error.code !== 'not_found') showBlock(await createErrorBlock(conversationId, tool.name, parsed.data, outcome.error));

          await reply(outcome.summary);
          continue;
        }

        if (tool.view && tool.view !== 'lookup') {
          const block = await createViewBlock(conversationId, tool, parsed.data, outcome.data);
          showBlock(block);
        }

        await reply(outcome.summary);
      }

      if (waitingUser) return;

      if (needsRepair) {
        repairs += 1;
        if (repairs > MAX_REPAIRS) return;
      }
    }
  });
}

export async function runAgentTurnSafely(input: RunTurnInput) {
  try {
    await runAgentTurn(input);
    input.emit({ type: 'done' });
  } catch (error) {
    // Usuário saiu da página ou clicou em parar: não é falha.
    if (input.signal?.aborted) return;

    console.error('[agent:turn]', error);

    if (error instanceof LlmUnavailableError || (error instanceof Error && error.name === 'TimeoutError')) {
      input.emit({ type: 'error', message: LLM_UNAVAILABLE });
    } else {
      input.emit({ type: 'error', message: { 'pt-br': 'Erro inesperado no assistente.', 'es-mx': 'Error inesperado en el asistente.', 'en-us': 'Unexpected assistant error.' } });
    }
  }
}
