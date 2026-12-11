'use client';

import type { IBlock } from '@/src/resources/block/models/Block';
import type { ErrorPayload, ViewPayload } from '@/src/shared/chat/blocks';
import { UtilsIf } from '@/src/components/utils/If';
import { ViewRenderer } from '../views/ViewRenderer';
import { BlockCard } from './BlockCard';
import { ChoiceBlock } from './ChoiceBlock';
import { ConfirmBlock } from './ConfirmBlock';
import { ErrorNotice } from './ErrorNotice';
import { FormBlock } from './FormBlock';

const FLUSH_VIEWS = new Set(['stock', 'items', 'products', 'units', 'categories', 'storages', 'movements', 'movements_summary', 'packages', 'users', 'registration_requests']);

export function BlockBody({ block }: { block: IBlock }) {
  return (
    <UtilsIf
      cases={[
        {
          condition: block.kind === 'view',
          content: () => (
            <ViewRenderer
              block={block}
              payload={block.payload as ViewPayload}
            />
          ),
        },
        { condition: block.kind === 'form', content: () => <FormBlock block={block} /> },
        { condition: block.kind === 'confirm', content: () => <ConfirmBlock block={block} /> },
        { condition: block.kind === 'choice', content: () => <ChoiceBlock block={block} /> },
        { content: () => <ErrorNotice error={(block.payload as ErrorPayload).error} /> },
      ]}
    />
  );
}

export function BlockRenderer({ block }: { block: IBlock }) {
  const flush = block.kind === 'view' && FLUSH_VIEWS.has((block.payload as ViewPayload).view);

  return (
    <BlockCard
      block={block}
      flush={flush}
    >
      <BlockBody block={block} />
    </BlockCard>
  );
}
