'use client';

import { useCallback, useRef, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import type { IBlock } from '@/src/resources/block/models/Block';
import { queryBlockService } from '@/src/resources/block/services/queryBlock';
import { submitInteractionService } from '@/src/resources/block/services/submitInteraction';

type ModalEntry = { block: IBlock; origin: string | null };

const isInteraction = (block: IBlock) => block.kind === 'form' || block.kind === 'confirm';

// Ações da interface abrem em modais empilhados (uma lista aberta num modal pode abrir outra ação por cima).
export function useActionModal({ onTimelineBlock }: { onTimelineBlock: (block: IBlock) => void }) {
  const { t } = useTranslation();

  const [stack, setStack] = useState<ModalEntry[]>([]);
  const stackRef = useRef<ModalEntry[]>([]);

  const commit = useCallback((next: ModalEntry[]) => {
    stackRef.current = next;
    setStack(next);
  }, []);

  const replaceBlock = useCallback((block: IBlock) => {
    if (stackRef.current.some(current => current.block.id === block.id)) commit(stackRef.current.map(current => (current.block.id === block.id ? { ...current, block } : current)));
    else onTimelineBlock(block);
  }, [commit, onTimelineBlock]);

  const updateBlock = useCallback((block: IBlock) => {
    const entry = stackRef.current.find(current => current.block.id === block.id);

    if (!entry || !isInteraction(block) || block.status === 'pending') {
      replaceBlock(block);
      return;
    }

    commit(stackRef.current.filter(current => current.block.id !== block.id));

    if (block.status !== 'done') return;

    notifications.show({ color: 'green', message: t('chat.blocks.notifications.done') });

    // A visualização de onde a ação saiu (estoque, receita, lista) é refeita para não mostrar números antigos.
    if (entry.origin) queryBlockService({ blockId: entry.origin, body: {} }).then(res => replaceBlock(res.data)).catch(() => null);
  }, [commit, replaceBlock, t]);

  const open = useCallback((block: IBlock, origin: string | null) => {
    commit([...stackRef.current, { block, origin }]);
  }, [commit]);

  const close = useCallback(() => {
    const top = stackRef.current.at(-1);

    if (!top) return;

    commit(stackRef.current.slice(0, -1));

    if (isInteraction(top.block) && top.block.status === 'pending') submitInteractionService({ blockId: top.block.id, body: { action: 'cancel' } }).catch(() => null);
  }, [commit]);

  return { modalBlock: stack.at(-1)?.block ?? null, updateBlock, open, close };
}
