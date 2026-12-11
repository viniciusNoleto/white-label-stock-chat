'use client';

import { Badge } from '@mantine/core';
import type { TFunction } from 'i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { formatDate, formatDateTime, formatQuantity } from '@/src/utils/format';
import { ExpirationBadge } from './ExpirationBadge';

export type RowAction = { tool: string; icon: string; labelKey: string; color?: string; args: (row: any) => Record<string, any>; hidden?: (row: any) => boolean };

export type ListConfig = {
  columns: (t: TFunction) => Record<string, string>;
  cells?: (t: TFunction, language: string) => Record<string, (ctx: { item: any }) => React.ReactNode>;
  rowKey?: (row: any) => string | number;
  actions?: RowAction[];
};

const unitOf = (row: any) => row.product?.unit?.abbreviation ?? row.unit?.abbreviation ?? row.unit_abbreviation;

const view = (tool: string): RowAction => ({ tool, icon: 'lucide:eye', labelKey: 'common.actions.view', args: row => ({ id: row.id }) });

const edit = (tool: string): RowAction => ({ tool, icon: 'lucide:pencil', labelKey: 'common.actions.edit', args: row => ({ id: row.id }) });

const remove = (tool: string): RowAction => ({ tool, icon: 'lucide:trash-2', labelKey: 'common.actions.delete', color: 'red', args: row => ({ id: row.id }) });

function Categories({ categories }: { categories: { id: number; name: string; color_hex: string }[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      <UtilsFor
        each={categories ?? []}
        eachKey={({ item }) => item.id}
        empty="—"
      >
        {({ item }) => (
          <Badge
            variant="dot"
            color={item.color_hex}
          >
            {item.name}
          </Badge>
        )}
      </UtilsFor>
    </span>
  );
}

export function ColorSwatch({ color }: { color: string }) {
  return (
    <span className="flex items-center gap-2 font-mono text-xs">
      <span
        className="size-4 border border-black/10"
        style={{ backgroundColor: color }}
      />

      {color}
    </span>
  );
}

export const LIST_CONFIGS: Record<string, ListConfig> = {
  stock: {
    rowKey: row => row.key,
    columns: t => ({ product: t('fields.product_id'), item: t('chat.views.columns.code'), quantity: t('fields.quantity'), reserved_quantity: t('chat.views.columns.reserved'), expired_quantity: t('chat.views.columns.expired'), next_expires_at: t('chat.views.columns.nextExpiration'), storages: t('fields.storage_id') }),
    cells: (t, language) => ({
      product: ({ item }) => item.product.name,
      item: ({ item }) => item.item?.code ?? t('chat.views.items', { count: item.items_count }),
      quantity: ({ item }) => formatQuantity(item.quantity, language, unitOf(item)),
      reserved_quantity: ({ item }) => formatQuantity(item.reserved_quantity, language, unitOf(item)),
      expired_quantity: ({ item }) => formatQuantity(item.expired_quantity, language, unitOf(item)),
      next_expires_at: ({ item }) => <ExpirationBadge date={item.next_expires_at} />,
      storages: ({ item }) => (item.storages ?? []).map((storage: any) => storage.name).join(', ') || '—',
    }),
    actions: [{ tool: 'items_list', icon: 'lucide:list', labelKey: 'chat.views.actions.items', args: row => ({ product_id: row.product.id }), hidden: row => row.kind === 'record' }],
  },
  items: {
    columns: t => ({ code: t('chat.views.columns.code'), product: t('fields.product_id'), quantity: t('fields.quantity'), reserved_quantity: t('chat.views.columns.reserved'), produced_at: t('fields.produced_at'), expires_at: t('fields.expires_at'), storage: t('fields.storage_id') }),
    cells: (t, language) => ({
      code: ({ item }) => <span className="font-mono text-xs">{item.code}</span>,
      product: ({ item }) => item.product.name,
      quantity: ({ item }) => formatQuantity(item.quantity, language, unitOf(item)),
      reserved_quantity: ({ item }) => formatQuantity(item.reserved_quantity, language, unitOf(item)),
      produced_at: ({ item }) => formatDate(item.produced_at, language),
      expires_at: ({ item }) => <ExpirationBadge date={item.expires_at} />,
      storage: ({ item }) => item.storage?.name ?? '—',
    }),
    actions: [
      { tool: 'item_adjust_quantity', icon: 'lucide:diff', labelKey: 'chat.views.actions.adjust', args: row => ({ id: row.id }), hidden: row => !!row.product?.is_atomic },
      edit('item_update'),
      { tool: 'item_write_off', icon: 'lucide:package-x', labelKey: 'chat.views.actions.writeOff', color: 'red', args: row => ({ id: row.id }) },
    ],
  },
  products: {
    columns: t => ({ name: t('fields.name'), sku: t('fields.sku'), stock_quantity: t('chat.views.columns.stock'), expired_quantity: t('chat.views.columns.expired'), is_atomic: t('chat.views.columns.type'), categories: t('fields.category_ids') }),
    cells: (t, language) => ({
      sku: ({ item }) => <span className="font-mono text-xs">{item.sku ?? '—'}</span>,
      stock_quantity: ({ item }) => formatQuantity(item.stock_quantity, language, unitOf(item)),
      expired_quantity: ({ item }) => formatQuantity(item.expired_quantity, language, unitOf(item)),
      is_atomic: ({ item }) => <Badge color={item.is_atomic ? 'gray' : 'primary'}>{t(item.is_atomic ? 'chat.views.atomic' : 'chat.views.bulk')}</Badge>,
      categories: ({ item }) => <Categories categories={item.categories} />,
    }),
    actions: [view('product_get'), { tool: 'items_create', icon: 'lucide:package-plus', labelKey: 'chat.views.actions.produce', args: row => ({ product_id: row.id }) }, edit('product_update'), remove('product_delete')],
  },
  units: { columns: (t => ({ id: '#', name: t('fields.name'), abbreviation: t('fields.abbreviation') })), actions: [edit('unit_update'), remove('unit_delete')] },
  categories: {
    columns: t => ({ id: '#', name: t('fields.name'), color_hex: t('fields.color_hex') }),
    cells: () => ({ color_hex: ({ item }) => <ColorSwatch color={item.color_hex} /> }),
    actions: [edit('category_update'), remove('category_delete')],
  },
  storages: { columns: t => ({ id: '#', name: t('fields.name'), description: t('fields.description') }), cells: () => ({ description: ({ item }) => item.description || '—' }), actions: [edit('storage_update'), remove('storage_delete')] },
  movements: {
    columns: t => ({ created_at: t('chat.views.columns.when'), type: t('fields.type'), item_code: t('chat.views.columns.code'), product_name: t('fields.product_id'), quantity: t('fields.quantity'), balance: t('chat.views.columns.balance'), storage_name: t('fields.storage_id'), user_name: t('chat.views.columns.user') }),
    cells: (t, language) => ({
      created_at: ({ item }) => formatDateTime(item.created_at, language),
      type: ({ item }) => (
        <span className="flex flex-col">
          {t(`enums.movementType.${item.type}`)}

          {item.reason ? <span className="text-xs text-gray-500">{t(`enums.writeOffReason.${item.reason}`)}</span> : null}
        </span>
      ),
      item_code: ({ item }) => <span className="font-mono text-xs">{item.item_code ?? '—'}</span>,
      quantity: ({ item }) => formatQuantity(item.quantity, language, item.unit_abbreviation),
      balance: ({ item }) => formatQuantity(item.balance, language, item.unit_abbreviation),
      storage_name: ({ item }) => item.storage_name ?? '—',
      user_name: ({ item }) => item.user_name ?? '—',
    }),
  },
  movements_summary: {
    rowKey: row => `${row.product_id}-${row.type}-${row.reason}`,
    columns: t => ({ product_name: t('fields.product_id'), type: t('fields.type'), reason: t('fields.reason'), quantity: t('fields.quantity'), movements_count: t('chat.views.columns.movements') }),
    cells: (t, language) => ({
      type: ({ item }) => t(`enums.movementType.${item.type}`),
      reason: ({ item }) => (item.reason ? t(`enums.writeOffReason.${item.reason}`) : '—'),
      quantity: ({ item }) => formatQuantity(item.quantity, language, item.unit_abbreviation),
    }),
  },
  packages: {
    columns: t => ({ id: '#', recipient: t('fields.recipient'), status: t('fields.status'), items: t('fields.items'), created_at: t('chat.views.columns.createdAt'), delivered_at: t('chat.views.columns.deliveredAt') }),
    cells: (t, language) => ({
      recipient: ({ item }) => item.recipient || '—',
      status: ({ item }) => <Badge color={item.status === 'delivered' ? 'green' : 'yellow'}>{t(`enums.packageStatus.${item.status}`)}</Badge>,
      items: ({ item }) => (item.items ?? []).map((line: any) => `${line.name} (${formatQuantity(line.quantity, language, line.unit?.abbreviation)})`).join(', ') || '—',
      created_at: ({ item }) => formatDateTime(item.created_at, language),
      delivered_at: ({ item }) => formatDateTime(item.delivered_at, language),
    }),
    actions: [
      view('package_get'),
      { tool: 'package_deliver', icon: 'lucide:truck', labelKey: 'chat.views.actions.deliver', args: row => ({ id: row.id }), hidden: row => row.status !== 'pending' },
      { ...edit('package_update'), hidden: row => row.status !== 'pending' },
      { ...remove('package_delete'), hidden: row => row.status !== 'pending' },
    ],
  },
  users: {
    columns: t => ({ id: '#', name: t('fields.name'), email: t('fields.email'), is_admin: t('chat.views.columns.role'), created_at: t('chat.views.columns.createdAt') }),
    cells: (t, language) => ({
      is_admin: ({ item }) => <Badge color={item.is_admin ? 'primary' : 'gray'}>{t(item.is_admin ? 'header.admin' : 'chat.views.member')}</Badge>,
      created_at: ({ item }) => formatDateTime(item.created_at, language),
    }),
    actions: [
      { tool: 'user_reset_password', icon: 'lucide:key-round', labelKey: 'chat.views.actions.resetPassword', args: row => ({ id: row.id }) },
      remove('user_delete'),
    ],
  },
  registration_requests: {
    columns: t => ({ id: '#', name: t('fields.name'), email: t('fields.email'), created_at: t('chat.views.columns.createdAt') }),
    cells: (_, language) => ({ created_at: ({ item }) => formatDateTime(item.created_at, language) }),
    actions: [
      { tool: 'registration_approve', icon: 'lucide:check', labelKey: 'chat.views.actions.approve', color: 'green', args: row => ({ id: row.id }) },
      { tool: 'registration_reject', icon: 'lucide:x', labelKey: 'chat.views.actions.reject', color: 'red', args: row => ({ id: row.id }) },
    ],
  },
};
