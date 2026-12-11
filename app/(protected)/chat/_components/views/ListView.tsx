'use client';

import { useTranslation } from 'react-i18next';
import { UtilsTable, type TableAction } from '@/src/components/utils/Table';
import { useQueryBlockLogicData } from '@/src/resources/block/logics/QueryBlock';
import type { IBlock } from '@/src/resources/block/models/Block';
import { useChat } from '../ChatContext';
import { LIST_CONFIGS } from './listConfigs';

export function ListView({ block, kind, data }: { block: IBlock; kind: string; data: Record<string, any> }) {
  const { t, i18n } = useTranslation();
  const { busy, runAction, updateBlock } = useChat();

  const config = LIST_CONFIGS[kind];
  const rows: any[] = data.items ?? [];
  const meta = data.meta;

  const {
    queryBlockMutation: { mutate: queryBlock, isLoading: queryBlockIsLoading },
  } = useQueryBlockLogicData({ blockId: block.id, onBlock: updateBlock });

  function actions({ item: row }: { item: any }): TableAction<any>[] {
    return (config.actions ?? [])
      .filter(action => !action.hidden?.(row))
      .map(action => ({
        variant: 'outline',
        icon: action.icon,
        label: t(action.labelKey),
        color: action.color,
        disabled: busy,
        onClick: () => runAction(action.tool, action.args(row), block.id),
      }));
  }

  const pagination = meta && meta.last_page > 1
    ? { page: meta.page, lastPage: meta.last_page, perPage: meta.per_page, setPage: (page: number) => queryBlock({ page }) }
    : {};

  return (
    <UtilsTable
      rows={rows}
      columns={config.columns(t)}
      renderCells={config.cells?.(t, i18n.language)}
      rowKey={({ item }) => config.rowKey?.(item) ?? item.id}
      actions={config.actions?.length ? actions : undefined}
      loading={queryBlockIsLoading}
      emptyText={t('chat.views.empty')}
      alias={meta ? t('chat.views.total', { count: meta.total }) : undefined}
      {...pagination}
    />
  );
}
