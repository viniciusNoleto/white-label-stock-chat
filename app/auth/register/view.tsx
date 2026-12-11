'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { UtilsIf } from '@/src/components/utils/If';
import { useRegisterLogicData, RegisterLogicComponent } from '@/src/resources/auth/logics/Register';
import { usePageTitle } from '@/src/utils/hooks';

export function RegisterView() {
  const { t } = useTranslation();

  const [sentTo, setSentTo] = useState<string | null>(null);

  usePageTitle(t('auth.register.title'));

  const registerLogicData = useRegisterLogicData({ onSuccess: setSentTo });

  return (
    <>
      <UtilsIf
        cases={[
          {
            condition: !!sentTo,
            content: () => (
              <div className="flex flex-col gap-3">
                <span className="center-flex size-12 border border-primary-200 bg-primary-50 text-primary-600 dark:border-primary-900 dark:bg-primary-950/50 dark:text-primary-300">
                  <Icon
                    icon="lucide:mail-check"
                    className="size-6"
                  />
                </span>

                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {t('auth.register.sent.title')}
                </h1>

                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('auth.register.sent.description', { email: sentTo })}
                </p>
              </div>
            ),
          },
          {
            content: () => (
              <>
                <div className="flex flex-col gap-1">
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {t('auth.register.title')}
                  </h1>

                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t('auth.register.subtitle')}
                  </p>
                </div>

                <RegisterLogicComponent logicData={registerLogicData} />
              </>
            ),
          },
        ]}
      />

      <p className="border-t border-gray-200 pt-5 text-center text-sm text-gray-600 dark:border-neutral-800 dark:text-gray-400">
        {t('auth.register.hasAccount')}
        {' '}
        <Link
          href="/auth/login"
          className="font-medium text-primary-600 underline-offset-4 hover:underline dark:text-primary-300"
        >
          {t('auth.register.backToLogin')}
        </Link>
      </p>
    </>
  );
}
