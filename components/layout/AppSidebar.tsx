'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Icon } from '@iconify/react';
import { Modal } from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { FormButton } from '@/src/components/form/Button';
import { cn } from '@/src/libs/utils';
import { GET_CONVERSATIONS_KEY, getConversationsService } from '@/src/resources/conversation/services/getConversations';
import { DeleteConversationLogicComponent, useDeleteConversationLogicData } from '@/src/resources/conversation/logics/DeleteConversation';
import type { IConversation } from '@/src/resources/conversation/models/Conversation';
import { BrandMark } from './BrandMark';

const PARCELS = [
  { width: 12, height: 10, delay: 2 },
  { width: 9, height: 7, delay: 3.6 },
];

export function AppSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const [deleting, setDeleting] = useState<IConversation | null>(null);

  const { data: conversationsData } = useQuery({
    queryKey: GET_CONVERSATIONS_KEY,
    queryFn: ({ signal }) => getConversationsService({ signal }),
  });

  const conversations = conversationsData?.data ?? [];

  const deleteConversationLogicData = useDeleteConversationLogicData({
    onSuccess: (conversationId) => {
      setDeleting(null);
      queryClient.invalidateQueries(GET_CONVERSATIONS_KEY);

      if (pathname === `/chat/${conversationId}`) router.push('/chat');
    },
  });

  return (
    <>
      <div
        aria-hidden
        className={cn('fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden', open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')}
        onClick={onClose}
      />

      <aside
        id="app-sidebar"
        aria-label={t('sidebar.section')}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col border-r border-gray-200 bg-white transition-transform duration-200 ease-in-out lg:static lg:z-auto lg:translate-x-0 dark:border-neutral-800 dark:bg-neutral-900',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5 dark:border-neutral-800">
          <Link
            href="/chat"
            onClick={onClose}
          >
            <BrandMark />
          </Link>

          <button
            type="button"
            aria-label={t('common.actions.close')}
            onClick={onClose}
            className="flex size-8 items-center justify-center text-gray-500 hover:bg-gray-100 lg:hidden dark:hover:bg-neutral-800"
          >
            <Icon icon="lucide:x" />
          </button>
        </div>

        <div className="px-5 pt-5">
          <FormButton
            color="primary"
            leftIcon="lucide:message-square-plus"
            fullWidth
            onClick={() => {
              onClose();
              router.push('/chat');
            }}
          >
            {t('sidebar.newChat')}
          </FormButton>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pt-5">
          <p className="px-5 pb-1.5 text-[13px] text-gray-500 dark:text-gray-400">
            {t('sidebar.conversations')}
          </p>

          <UtilsFor
            each={conversations}
            eachKey={({ item }) => item.id}
            empty={(
              <p className="px-5 py-2 text-sm text-gray-500 dark:text-gray-400">
                {t('sidebar.noConversations')}
              </p>
            )}
          >
            {({ item }) => {
              const active = pathname === `/chat/${item.id}`;

              return (
                <div className="group relative flex items-center">
                  <Link
                    href={`/chat/${item.id}`}
                    onClick={onClose}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex h-10 min-w-0 flex-1 items-center gap-3 pl-5 pr-10 text-[15px] text-gray-700 outline-none transition-colors hover:bg-stone-50 hover:text-gray-950 dark:text-gray-300 dark:hover:bg-neutral-800/60 dark:hover:text-white',
                      active && 'bg-primary-500/8! font-medium text-primary-700! dark:bg-primary-500/15! dark:text-primary-200!',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('absolute inset-y-0 left-0 w-[3px]', active ? 'bg-primary-500' : 'bg-transparent')}
                    />

                    <Icon
                      icon="lucide:message-square"
                      className={cn('size-[18px] shrink-0', active ? 'text-primary-600 dark:text-primary-300' : 'text-gray-500 dark:text-gray-400')}
                    />

                    <span className="flex-1 truncate transition-transform duration-200 ease-out group-hover:translate-x-1 motion-reduce:transition-none">
                      {item.title}
                    </span>
                  </Link>

                  <button
                    type="button"
                    aria-label={t('chat.conversations.delete.label')}
                    onClick={() => setDeleting(item)}
                    className="absolute right-2 flex size-7 items-center justify-center text-gray-400 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Icon icon="lucide:trash-2" />
                  </button>
                </div>
              );
            }}
          </UtilsFor>
        </nav>

        <div
          aria-hidden
          className="mt-4 flex shrink-0 flex-col"
        >
          <div className="relative h-3 overflow-hidden">
            <UtilsFor each={PARCELS}>
              {({ item }) => (
                <span
                  className="absolute bottom-0 block border border-primary-400 bg-primary-200 animate-sidebar-parcel dark:border-primary-700 dark:bg-primary-900"
                  style={{ width: item.width, height: item.height, animationDelay: `${item.delay}s` }}
                />
              )}
            </UtilsFor>
          </div>

          <div className="h-1.5 border-y border-stone-400/60 bg-conveyor-belt animate-conveyor-belt dark:border-neutral-700" />

          <div className="h-1 bg-hazard-stripes opacity-60" />
        </div>
      </aside>

      <Modal
        opened={!!deleting}
        onClose={() => setDeleting(null)}
        title={t('chat.conversations.delete.title')}
      >
        <UtilsIf condition={!!deleting}>
          {() => (
            <DeleteConversationLogicComponent
              logicData={deleteConversationLogicData}
              conversationId={deleting!.id}
              title={deleting!.title}
              onCancel={() => setDeleting(null)}
            />
          )}
        </UtilsIf>
      </Modal>
    </>
  );
}
