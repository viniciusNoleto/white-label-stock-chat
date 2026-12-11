'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useLoginLogicData, LoginLogicComponent } from '@/src/resources/auth/logics/Login';
import { usePageTitle } from '@/src/utils/hooks';

export function LoginView() {
  const { t } = useTranslation();
  const router = useRouter();

  usePageTitle(t('auth.login.title'));

  const loginLogicData = useLoginLogicData({
    onSuccess: () => {
      router.push('/chat');
      router.refresh();
    },
  });

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          {t('auth.login.title')}
        </h1>

        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t('auth.login.subtitle')}
        </p>
      </div>

      <LoginLogicComponent logicData={loginLogicData} />

      <p className="border-t border-gray-200 pt-5 text-center text-sm text-gray-600 dark:border-neutral-800 dark:text-gray-400">
        {t('auth.login.noAccount')}
        {' '}
        <Link
          href="/auth/register"
          className="font-medium text-primary-600 underline-offset-4 hover:underline dark:text-primary-300"
        >
          {t('auth.login.requestAccess')}
        </Link>
      </p>
    </>
  );
}
