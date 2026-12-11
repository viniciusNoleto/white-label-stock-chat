'use client';

import Image from 'next/image';
import { Icon } from '@iconify/react';
import { UtilsIf } from '@/src/components/utils/If';
import { cn } from '@/src/libs/utils';

export function MessageBubble({ role, content, streaming = false }: { role: 'user' | 'assistant'; content: string; streaming?: boolean }) {
  return (
    <UtilsIf
      cases={[
        {
          condition: role === 'user',
          content: () => (
            <div className="flex justify-end animate-block-enter">
              <div className="max-w-[85%] whitespace-pre-wrap border border-primary-200 bg-primary-500/8 px-3 py-2 text-sm text-gray-900 dark:border-primary-900 dark:bg-primary-500/15 dark:text-gray-100">
                {content}
              </div>
            </div>
          ),
        },
        {
          content: () => (
            <div className="flex items-start gap-3 animate-block-enter">
              <span className="center-flex size-7 shrink-0 border border-gray-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                <Image
                  src="/icon-128.png"
                  alt=""
                  width={16}
                  height={16}
                  className="size-4"
                />
              </span>

              <div className={cn('min-w-0 flex-1 whitespace-pre-wrap pt-1 text-sm leading-normal text-gray-800 dark:text-gray-200')}>
                {content}

                <UtilsIf condition={streaming}>
                  {() => (
                    <Icon
                      icon="lucide:minus"
                      className="ml-0.5 inline size-3.5 animate-pulse text-primary-500"
                    />
                  )}
                </UtilsIf>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
