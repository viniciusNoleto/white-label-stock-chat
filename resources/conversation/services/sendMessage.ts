import { appClient } from '@/src/utils/appClient';
import type { PayloadBody } from '@/src/shared/types/api';
import type { ITurnEvent } from '../models/TurnEvent';

export type SendMessageServicePayload = {
  content: string;
};

export async function sendMessageService({ conversationId, body, signal, onEvent }: PayloadBody<SendMessageServicePayload> & { conversationId: string; signal?: AbortSignal; onEvent: (event: ITurnEvent) => void }) {
  const res = await appClient.stream(`/api/chat/conversations/${conversationId}/messages`, { body, signal });
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;

    pending += value;
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';

    lines.filter(Boolean).forEach(line => onEvent(JSON.parse(line)));
  }

  if (pending.trim()) onEvent(JSON.parse(pending));
}
