import 'server-only';

import { notFound } from 'next/navigation';
import { dehydrate, Hydrate } from '@tanstack/react-query';
import { verifySession } from '@/libs/auth/session';
import { getQueryClient, toQueryResponse } from '@/libs/queryClient';
import { buildTimeline } from '@/libs/agent/timeline';
import { getConversationRepository } from '@/src/resources/conversation/repositories/conversations';
import { GET_CONVERSATION_KEY } from '@/src/resources/conversation/services/getConversation';
import { ConversationDetail } from '@/src/resources/conversation/models/Timeline';
import { ChatView } from '../view';

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await verifySession();
  const { id } = await params;
  const conversation = await getConversationRepository(user.id, id);

  if (!conversation) notFound();

  const queryClient = getQueryClient();

  await queryClient.fetchQuery({
    queryKey: GET_CONVERSATION_KEY(id),
    queryFn: async () => toQueryResponse({ conversation, timeline: await buildTimeline(id) }, ConversationDetail),
  });

  return (
    <Hydrate state={dehydrate(queryClient)}>
      <ChatView
        user={user}
        conversationId={id}
      />
    </Hydrate>
  );
}
