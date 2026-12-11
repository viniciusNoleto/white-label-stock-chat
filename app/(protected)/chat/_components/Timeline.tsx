'use client';

import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import type { ITimelineEntry } from '@/src/resources/conversation/models/Timeline';
import { BlockRenderer } from './blocks/BlockRenderer';
import { MessageBubble } from './MessageBubble';

export function Timeline({ entries }: { entries: ITimelineEntry[] }) {
  return (
    <UtilsFor
      each={entries}
      eachKey={({ item }) => (item.type === 'block' ? `b-${item.block.id}` : `m-${item.id}`)}
    >
      {({ item }) => (
        <UtilsIf
          cases={[
            { condition: item.type === 'block', content: () => <BlockRenderer block={(item as Extract<ITimelineEntry, { type: 'block' }>).block} /> },
            {
              content: () => (
                <MessageBubble
                  role={(item as Extract<ITimelineEntry, { type: 'message' }>).role}
                  content={(item as Extract<ITimelineEntry, { type: 'message' }>).content}
                />
              ),
            },
          ]}
        />
      )}
    </UtilsFor>
  );
}
