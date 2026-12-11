'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Icon } from '@iconify/react';
import { Popover } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsIf } from '@/src/components/utils/If';
import { useLogoutLogicData } from '@/src/resources/auth/logics/Logout';
import type { IAuthUser } from '@/src/resources/auth/models/AuthUser';
import { GET_CONVERSATIONS_KEY, getConversationsService } from '@/src/resources/conversation/services/getConversations';
import { ColorSchemeSwitcher } from './ColorSchemeSwitcher';
import { LanguageSwitcher } from './LanguageSwitcher';

export function AppHeader({ user, onMenuClick }: { user: IAuthUser; onMenuClick: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  const { data: conversationsData } = useQuery({
    queryKey: GET_CONVERSATIONS_KEY,
    queryFn: ({ signal }) => getConversationsService({ signal }),
  });

  const conversations = conversationsData?.data ?? [];

  const conversationId = pathname.startsWith('/chat/') ? pathname.split('/')[2] : null;
  const currentTitle = conversations.find(conversation => conversation.id === conversationId)?.title ?? t('chat.newConversation');

  const {
    logoutMutation: { mutate: logout, isLoading: logoutIsLoading },
  } = useLogoutLogicData({
    onSuccess: () => {
      router.push('/auth/login');
      router.refresh();
    },
  });

  return (
    <header className="flex items-center justify-between gap-4 h-16 shrink-0 px-4 sm:px-8 border-b border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
      <div className="flex items-center gap-3 min-w-0">
        <FormButton
          variant="subtle"
          color="gray"
          icon="lucide:menu"
          tooltip={t('header.menu')}
          aria-controls="app-sidebar"
          onClick={onMenuClick}
          className="px-2.5! lg:hidden!"
        />

        <nav
          aria-label={t('header.breadcrumb')}
          className="min-w-0"
        >
          <ol className="flex items-center gap-1.5 text-sm">
            <li className="hidden sm:flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
              {t('sidebar.section')}

              <Icon
                icon="lucide:chevron-right"
                className="size-3.5 text-gray-400 dark:text-gray-500"
              />
            </li>

            <li
              aria-current="page"
              className="font-medium text-gray-900 dark:text-gray-100 truncate"
            >
              {currentTitle}
            </li>
          </ol>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 ml-auto">
        <LanguageSwitcher />

        <ColorSchemeSwitcher />

        <Popover
          position="bottom-end"
          offset={8}
          width={240}
        >
          <Popover.Target>
            <button
              type="button"
              aria-label={t('header.userMenu')}
              className="flex items-center gap-2.5 h-9 pl-1 pr-1 sm:pr-3 border border-gray-200 dark:border-gray-700 hover:bg-gray-100/70 dark:hover:bg-neutral-800 transition-colors"
            >
              <span className="center-flex shrink-0 size-7 bg-primary-500 text-xs font-semibold text-white">
                {user.name.trim()[0]?.toUpperCase()}
              </span>

              <span className="hidden sm:block max-w-40 text-sm font-medium text-gray-700 dark:text-gray-300 truncate">
                {user.name}
              </span>
            </button>
          </Popover.Target>

          <Popover.Dropdown className="flex flex-col gap-3 p-3!">
            <div className="min-w-0 px-1">
              <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {user.name}
              </div>

              <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {user.email}
              </div>

              <UtilsIf condition={user.is_admin}>
                {() => (
                  <span className="mt-2 inline-flex h-6 items-center gap-1.5 border border-primary-300 bg-primary-50 px-2 text-xs font-medium text-primary-800 dark:border-primary-800 dark:bg-primary-950/50 dark:text-primary-200">
                    <Icon
                      icon="lucide:shield-check"
                      className="size-3.5"
                    />

                    {t('header.admin')}
                  </span>
                )}
              </UtilsIf>
            </div>

            <FormButton
              variant="default"
              leftIcon="lucide:log-out"
              loading={logoutIsLoading}
              fullWidth
              onClick={() => logout()}
            >
              {t('header.logout')}
            </FormButton>
          </Popover.Dropdown>
        </Popover>
      </div>
    </header>
  );
}
