import 'server-only';

import { verifySession } from '@/libs/auth/session';
import { ChatView } from './view';

export default async function ChatPage() {
  const user = await verifySession();

  return (
    <ChatView
      user={user}
      conversationId={null}
    />
  );
}
