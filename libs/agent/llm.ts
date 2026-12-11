import 'server-only';

import { readLlmEnv, type LlmEnv } from '@/libs/env';

export type LlmToolCall = { id: string; name: string; arguments: string };

export type LlmMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[] }
  | { role: 'tool'; content: string; tool_call_id: string };

export type LlmTool = {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type LlmResult = {
  content: string;
  toolCalls: LlmToolCall[];
  finishReason: string | null;
};

export class LlmUnavailableError extends Error {}

const THINK_OPEN = '<think>';
const THINK_CLOSE = '</think>';

// Qwen3 e afins podem mandar o raciocínio no próprio conteúdo: some da tela e do histórico.
export function createThinkFilter(onText: (text: string) => void) {
  let buffer = '';
  let thinking = false;

  return {
    push(chunk: string) {
      buffer += chunk;

      while (buffer) {
        if (thinking) {
          const end = buffer.indexOf(THINK_CLOSE);
          if (end === -1) {
            buffer = buffer.slice(-THINK_CLOSE.length);
            return;
          }

          buffer = buffer.slice(end + THINK_CLOSE.length);
          thinking = false;
          continue;
        }

        const start = buffer.indexOf(THINK_OPEN);

        if (start === -1) {
          const safe = buffer.length - (THINK_OPEN.length - 1);
          if (safe <= 0) return;

          onText(buffer.slice(0, safe));
          buffer = buffer.slice(safe);
          return;
        }

        if (start > 0) onText(buffer.slice(0, start));

        buffer = buffer.slice(start + THINK_OPEN.length);
        thinking = true;
      }
    },
    flush() {
      if (!thinking && buffer) onText(buffer);
      buffer = '';
    },
  };
}

// Alguns modelos pequenos escrevem a chamada no texto em vez de usar `tool_calls`.
export function extractInlineToolCalls(content: string): { content: string; toolCalls: LlmToolCall[] } {
  const toolCalls: LlmToolCall[] = [];
  const cleaned = content.replace(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g, (_, json: string) => {
    try {
      const parsed = JSON.parse(json);

      if (typeof parsed?.name === 'string') {
        toolCalls.push({ id: `inline_${toolCalls.length}_${Date.now()}`, name: parsed.name, arguments: JSON.stringify(parsed.arguments ?? {}) });
        return '';
      }
    } catch {
      return _;
    }

    return _;
  });

  return { content: cleaned.trim(), toolCalls };
}

type ChatOptions = {
  messages: LlmMessage[];
  tools: LlmTool[];
  onText?: (text: string) => void;
  signal?: AbortSignal;
  env?: LlmEnv;
};

export async function chatCompletion({ messages, tools, onText, signal, env = readLlmEnv() }: ChatOptions): Promise<LlmResult> {
  const timeout = AbortSignal.timeout(env.timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;

  try {
    response = await fetch(`${env.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.apiKey}` },
      body: JSON.stringify({
        model: env.model,
        messages,
        tools: tools.length ? tools : undefined,
        temperature: env.temperature,
        stream: true,
        ...(env.noThink ? { reasoning_effort: 'none' } : {}),
      }),
      signal: requestSignal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;

    throw new LlmUnavailableError(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
  }

  if (!response.ok || !response.body) {
    throw new LlmUnavailableError(`LLM HTTP ${response.status}: ${(await response.text().catch(() => '')).slice(0, 300)}`);
  }

  let content = '';
  let finishReason: string | null = null;
  const calls = new Map<number, LlmToolCall>();
  const filter = createThinkFilter(text => {
    content += text;
    onText?.(text);
  });

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;

    pending += value;
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') continue;

      let chunk: any;

      try {
        chunk = JSON.parse(data);
      } catch {
        continue;
      }

      const choice = chunk.choices?.[0];
      if (!choice) continue;

      if (choice.finish_reason) finishReason = choice.finish_reason;

      const delta = choice.delta ?? {};

      if (typeof delta.content === 'string' && delta.content) filter.push(delta.content);

      for (const call of delta.tool_calls ?? []) {
        const index = call.index ?? calls.size;
        const current = calls.get(index) ?? { id: call.id ?? `call_${index}_${Date.now()}`, name: '', arguments: '' };

        if (call.id) current.id = call.id;
        if (call.function?.name) current.name += call.function.name;
        if (call.function?.arguments) current.arguments += call.function.arguments;

        calls.set(index, current);
      }
    }
  }

  filter.flush();

  const toolCalls = [...calls.values()].filter(call => call.name);

  if (toolCalls.length) return { content: content.trim(), toolCalls, finishReason };

  const inline = extractInlineToolCalls(content);

  return { content: inline.content, toolCalls: inline.toolCalls, finishReason };
}
