'use client';

import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { resolveApiMessage } from '@/src/utils/apiMessage';
import { createConversationService } from '../services/createConversation';
import { sendMessageService } from '../services/sendMessage';
import { GET_CONVERSATION_KEY } from '../services/getConversation';
import { GET_CONVERSATIONS_KEY } from '../services/getConversations';
import type { ITimelineEntry } from '../models/Timeline';

export type ChatStatus = 'idle' | 'queued' | 'thinking' | 'tool';

export function useSendMessageLogicData({ conversationId, onConversationCreated }: { conversationId: string | null; onConversationCreated: (conversationId: string) => void }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<ChatStatus>('idle');
  const [queuePosition, setQueuePosition] = useState(0);
  const [runningTool, setRunningTool] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [liveEntries, setLiveEntries] = useState<ITimelineEntry[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  async function send(content: string) {
    const text = content.trim();
    if (!text || status !== 'idle') return;

    setStatus('thinking');
    setStreamingText('');
    setLiveEntries([{ type: 'message', id: -Date.now(), seq: Number.MAX_SAFE_INTEGER - 1, role: 'user', content: text, created_at: new Date().toISOString() }]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let id = conversationId;

      if (!id) {
        const created = await createConversationService({ body: {} });
        id = created.data.id;
        onConversationCreated(id);
      }

      await sendMessageService({
        conversationId: id,
        body: { content: text },
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'queued') {
            setStatus('queued');
            setQueuePosition(event.position);
          }

          if (event.type === 'status') {
            setStatus(event.status);
            setRunningTool(event.tool ?? null);
            if (event.status === 'thinking') setStreamingText('');
          }

          if (event.type === 'token') setStreamingText(previous => previous + event.text);

          if (event.type === 'message') {
            setStreamingText('');
            setLiveEntries(previous => [...previous, { type: 'message', ...event.message }]);
          }

          if (event.type === 'block') setLiveEntries(previous => [...previous, { type: 'block', seq: Number.MAX_SAFE_INTEGER, block: event.block }]);

          if (event.type === 'error') {
            notifications.show({ title: t('common.notifications.errorTitle'), message: resolveApiMessage(event.message, i18n.language), color: 'red' });
          }
        },
      });

      await queryClient.invalidateQueries(GET_CONVERSATION_KEY(id));
      queryClient.invalidateQueries(GET_CONVERSATIONS_KEY);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        notifications.show({
          title: t('common.notifications.errorTitle'),
          message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('chat.notifications.sendError'),
          color: 'red',
        });
      }
    } finally {
      abortRef.current = null;
      setLiveEntries([]);
      setStreamingText('');
      setRunningTool(null);
      setStatus('idle');
    }
  }

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { status, queuePosition, runningTool, streamingText, liveEntries, send, stop };
}
