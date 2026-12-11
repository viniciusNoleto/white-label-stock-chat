'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { produce } from 'immer';
import { usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import { UtilsBoxLoader } from '@/src/components/utils/BoxLoader';
import { PageHeader } from '@/src/components/layout/PageHeader';
import { usePageTitle } from '@/src/utils/hooks';
import type { IAuthUser } from '@/src/resources/auth/models/AuthUser';
import type { IBlock } from '@/src/resources/block/models/Block';
import { useCreateActionLogicData } from '@/src/resources/block/logics/CreateAction';
import { useSendMessageLogicData } from '@/src/resources/conversation/logics/SendMessage';
import { GET_CONVERSATION_KEY, getConversationService } from '@/src/resources/conversation/services/getConversation';
import { GET_CONVERSATIONS_KEY } from '@/src/resources/conversation/services/getConversations';
import type { ConversationDetail } from '@/src/resources/conversation/models/Timeline';
import type { AppApiResponse } from '@/src/utils/appClient';
import { ChatContext, type ChatContextValue } from './_components/ChatContext';
import { Composer } from './_components/Composer';
import { MessageBubble } from './_components/MessageBubble';
import { QuickPrompts } from './_components/QuickPrompts';
import { StatusLine } from './_components/StatusLine';
import { Timeline } from './_components/Timeline';
import { ActionModal } from './_components/blocks/ActionModal';
import { useActionModal } from './_components/useActionModal';

export function ChatView({ user, conversationId: initialConversationId }: { user: IAuthUser; conversationId: string | null }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [conversationId, setConversationId] = useState(initialConversationId);

  const { data: detailData, isLoading: detailIsLoading } = useQuery({
    queryKey: GET_CONVERSATION_KEY(conversationId ?? ''),
    queryFn: ({ signal }) => getConversationService({ signal, conversationId: conversationId! }),
    enabled: !!conversationId,
    staleTime: Infinity,
  });

  const detail = detailData?.data;

  usePageTitle(detail?.conversation.title ?? t('chat.newConversation'));

  const setTimeline = useCallback((id: string, recipe: (draft: ConversationDetail) => void) => {
    // ConversationDetail é classe e o immer não cria draft de classe: sem a cópia simples ele muta in-place e a query não re-renderiza.
    queryClient.setQueryData<AppApiResponse<ConversationDetail>>(GET_CONVERSATION_KEY(id), previous => previous && produce({ ...previous, data: { ...previous.data } }, (draft) => {
      recipe(draft.data as ConversationDetail);
    }));
  }, [queryClient]);

  const {
    status, queuePosition, runningTool, streamingText, liveEntries, send, stop,
  } = useSendMessageLogicData({
    conversationId,
    onConversationCreated: (id) => {
      queryClient.setQueryData(GET_CONVERSATION_KEY(id), { success: true, message: null, data: { conversation: { id, title: t('chat.newConversation'), created_at: '', updated_at: '' }, timeline: [] } });
      setConversationId(id);
      window.history.replaceState(null, '', `/chat/${id}`);
      queryClient.invalidateQueries(GET_CONVERSATIONS_KEY);
    },
  });

  const busy = status !== 'idle';

  const pathname = usePathname();
  const [lastPathname, setLastPathname] = useState(pathname);

  // A conversa criada aqui só troca a URL (replaceState): a página /chat continua montada, então "nova conversa" precisa zerar o estado.
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (pathname === '/chat') setConversationId(null);
  }

  useEffect(() => {
    if (pathname === '/chat') stop();
  }, [pathname, stop]);

  const updateTimelineBlock = useCallback((block: IBlock) => {
    if (!conversationId) return;

    setTimeline(conversationId, (draft) => {
      const entry = draft.timeline.find(current => current.type === 'block' && current.block.id === block.id);

      if (entry && entry.type === 'block') entry.block = block;
    });
  }, [conversationId, setTimeline]);

  const { modalBlock, updateBlock, open: openModal, close: closeModal } = useActionModal({ onTimelineBlock: updateTimelineBlock });

  const {
    createActionMutation: { mutate: createAction },
  } = useCreateActionLogicData({
    conversationId,
    onBlock: (block, origin) => openModal(block, origin),
  });

  const contextValue = useMemo<ChatContextValue>(() => ({
    isAdmin: user.is_admin,
    busy,
    updateBlock,
    runAction: (tool, args, origin) => createAction({ tool, args, origin }),
    sendText: text => send(text),
  }), [user.is_admin, busy, updateBlock, createAction, send]);

  const entries = useMemo(() => [...(detail?.timeline ?? []), ...liveEntries], [detail, liveEntries]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries.length, streamingText, status]);

  return (
    <ChatContext.Provider value={contextValue}>
      <PageHeader
        icon="lucide:messages-square"
        title={detail?.conversation.title ?? t('chat.newConversation')}
        subtitle={t('chat.subtitle')}
      />

      <div
        ref={scrollRef}
        className="relative flex-1 min-h-0 overflow-y-auto"
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-5 sm:px-8">
          <UtilsIf
            cases={[
              {
                condition: !!conversationId && detailIsLoading,
                content: () => (
                  <div className="center-flex py-16">
                    <UtilsBoxLoader />
                  </div>
                ),
              },
              {
                condition: entries.length === 0 && !busy,
                content: () => (
                  <QuickPrompts
                    disabled={busy}
                    onPick={send}
                  />
                ),
              },
              { content: () => <Timeline entries={entries} /> },
            ]}
          />

          <UtilsIf condition={!!streamingText}>
            {() => (
              <MessageBubble
                role="assistant"
                content={streamingText}
                streaming
              />
            )}
          </UtilsIf>

          <UtilsIf condition={busy && !streamingText}>
            {() => (
              <StatusLine
                status={status}
                queuePosition={queuePosition}
                tool={runningTool}
              />
            )}
          </UtilsIf>
        </div>
      </div>

      <div className="shrink-0 border-t border-gray-200 bg-white px-4 pt-3 pb-1 sm:px-8 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1.5">
          <Composer
            busy={busy}
            onSend={send}
            onStop={stop}
          />

          <p className="text-center text-[11px] text-gray-500 dark:text-gray-400">
            {t('chat.composer.hint')}
          </p>
        </div>
      </div>

      <ActionModal
        block={modalBlock}
        onClose={closeModal}
      />
    </ChatContext.Provider>
  );
}
