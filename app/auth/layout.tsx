import 'server-only';

import { redirect } from 'next/navigation';
import { getSessionFromCookie } from '@/libs/auth/session';
import { AuthScene } from '@/src/components/layout/AuthScene';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionFromCookie();

  if (session) redirect('/chat');

  return (
    <AuthScene>
      {children}
    </AuthScene>
  );
}
