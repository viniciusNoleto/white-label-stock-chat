'use client';

import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { FormButton } from '@/src/components/form/Button';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { UtilsTable } from '@/src/components/utils/Table';
import { formatDate, formatDateTime, formatQuantity } from '@/src/utils/format';
import { useContext } from 'react';
import { useChat, ViewOriginContext } from '../ChatContext';
import { ExpirationBadge } from './ExpirationBadge';
import { KeyValues } from './KeyValues';
import { ColorSwatch } from './listConfigs';

type ActionButton = { tool: string; icon: string; labelKey: string; color?: string; args: Record<string, any> };

function Actions({ actions }: { actions: ActionButton[] }) {
  const { t } = useTranslation();
  const { busy, runAction } = useChat();
  const origin = useContext(ViewOriginContext);

  return (
    <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-4 dark:border-neutral-800">
      <UtilsFor
        each={actions}
        eachKey={({ item }) => item.tool}
      >
        {({ item }) => (
          <FormButton
            size="xs"
            variant="default"
            color={item.color}
            leftIcon={item.icon}
            disabled={busy}
            onClick={() => runAction(item.tool, item.args, origin)}
          >
            {t(item.labelKey)}
          </FormButton>
        )}
      </UtilsFor>
    </div>
  );
}

export function ItemView({ data }: { data: Record<string, any> }) {
  const { t, i18n } = useTranslation();

  const unit = data.product?.unit?.abbreviation;

  return (
    <div className="flex flex-col gap-4">
      <KeyValues
        entries={[
          { label: t('chat.views.columns.code'), value: <span className="font-mono">{data.code}</span> },
          { label: t('fields.product_id'), value: data.product?.name },
          { label: t('fields.quantity'), value: formatQuantity(data.quantity, i18n.language, unit) },
          { label: t('chat.views.columns.reserved'), value: formatQuantity(data.reserved_quantity, i18n.language, unit) },
          { label: t('fields.produced_at'), value: formatDate(data.produced_at, i18n.language) },
          { label: t('fields.expires_at'), value: <ExpirationBadge date={data.expires_at} /> },
          { label: t('fields.storage_id'), value: data.storage?.name ?? '—' },
        ]}
      />

      <Actions
        actions={[
          ...(data.product?.is_atomic ? [] : [{ tool: 'item_adjust_quantity', icon: 'lucide:diff', labelKey: 'chat.views.actions.adjust', args: { id: data.id } }]),
          { tool: 'item_update', icon: 'lucide:pencil', labelKey: 'common.actions.edit', args: { id: data.id } },
          { tool: 'item_write_off', icon: 'lucide:package-x', labelKey: 'chat.views.actions.writeOff', color: 'red', args: { id: data.id } },
        ]}
      />
    </div>
  );
}

export function ProductView({ data }: { data: Record<string, any> }) {
  const { t, i18n } = useTranslation();

  const unit = data.unit?.abbreviation;

  return (
    <div className="flex flex-col gap-4">
      <KeyValues
        entries={[
          { label: t('fields.name'), value: data.name },
          { label: t('fields.sku'), value: <span className="font-mono">{data.sku ?? '—'}</span> },
          { label: t('fields.unit_id'), value: data.unit ? `${data.unit.name} (${unit})` : '—' },
          { label: t('chat.views.columns.type'), value: t(data.is_atomic ? 'chat.views.atomic' : 'chat.views.bulk') },
          { label: t('fields.shelf_life_days'), value: data.shelf_life_days ? t('chat.views.days', { count: data.shelf_life_days }) : '—' },
          { label: t('chat.views.columns.stock'), value: formatQuantity(data.stock_quantity, i18n.language, unit) },
          { label: t('chat.views.columns.reserved'), value: formatQuantity(data.reserved_quantity, i18n.language, unit) },
          { label: t('chat.views.columns.expired'), value: formatQuantity(data.expired_quantity, i18n.language, unit) },
          {
            label: t('fields.category_ids'),
            value: (
              <span className="flex flex-wrap gap-1">
                <UtilsFor
                  each={(data.categories ?? []) as any[]}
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
            ),
          },
        ]}
      />

      <UtilsIf condition={(data.components ?? []).length > 0}>
        {() => (
          <div className="border border-gray-200 dark:border-neutral-800">
            <UtilsTable
              title={t('fields.components')}
              rows={data.components as any[]}
              rowKey={({ item }) => item.id}
              columns={{ name: t('fields.name'), quantity_required: t('fields.quantity_required'), stock_quantity: t('chat.views.columns.stock') }}
              renderCells={{
                quantity_required: ({ item }) => formatQuantity(item.quantity_required, i18n.language, item.unit?.abbreviation),
                stock_quantity: ({ item }) => formatQuantity(item.stock_quantity, i18n.language, item.unit?.abbreviation),
              }}
            />
          </div>
        )}
      </UtilsIf>

      <Actions
        actions={[
          { tool: 'items_create', icon: 'lucide:package-plus', labelKey: 'chat.views.actions.produce', args: { product_id: data.id } },
          { tool: 'items_list', icon: 'lucide:list', labelKey: 'chat.views.actions.items', args: { product_id: data.id } },
          { tool: 'product_update', icon: 'lucide:pencil', labelKey: 'common.actions.edit', args: { id: data.id } },
          { tool: 'product_delete', icon: 'lucide:trash-2', labelKey: 'common.actions.delete', color: 'red', args: { id: data.id } },
        ]}
      />
    </div>
  );
}

export function RegistryView({ kind, data }: { kind: 'unit' | 'category' | 'storage'; data: Record<string, any> }) {
  const { t } = useTranslation();

  const entries = [{ label: t('fields.name'), value: data.name }];

  if (kind === 'unit') entries.push({ label: t('fields.abbreviation'), value: data.abbreviation });
  if (kind === 'category') entries.push({ label: t('fields.color_hex'), value: <ColorSwatch color={data.color_hex} /> as any });
  if (kind === 'storage') entries.push({ label: t('fields.description'), value: data.description || '—' });

  return (
    <div className="flex flex-col gap-4">
      <KeyValues entries={entries} />

      <Actions
        actions={[
          { tool: `${kind}_update`, icon: 'lucide:pencil', labelKey: 'common.actions.edit', args: { id: data.id } },
          { tool: `${kind}_delete`, icon: 'lucide:trash-2', labelKey: 'common.actions.delete', color: 'red', args: { id: data.id } },
        ]}
      />
    </div>
  );
}

export function PackageView({ data }: { data: Record<string, any> }) {
  const { t, i18n } = useTranslation();

  const pending = data.status === 'pending';

  return (
    <div className="flex flex-col gap-4">
      <KeyValues
        entries={[
          { label: '#', value: data.id },
          { label: t('fields.status'), value: <Badge color={pending ? 'yellow' : 'green'}>{t(`enums.packageStatus.${data.status}`)}</Badge> },
          { label: t('fields.recipient'), value: data.recipient || '—' },
          { label: t('chat.views.columns.createdBy'), value: data.created_by?.name ?? '—' },
          { label: t('chat.views.columns.createdAt'), value: formatDateTime(data.created_at, i18n.language) },
          { label: t('chat.views.columns.deliveredAt'), value: formatDateTime(data.delivered_at, i18n.language) },
          { label: t('fields.notes'), value: data.notes || '—' },
        ]}
      />

      <div className="border border-gray-200 dark:border-neutral-800">
        <UtilsTable
          title={t('fields.items')}
          rows={(data.items ?? []) as any[]}
          rowKey={({ item }) => item.product_id}
          columns={{ name: t('fields.product_id'), quantity: t('fields.quantity'), allocations: t('chat.views.columns.allocations') }}
          renderCells={{
            quantity: ({ item }) => formatQuantity(item.quantity, i18n.language, item.unit?.abbreviation),
            allocations: ({ item }) => (item.allocations ?? []).map((allocation: any) => `${allocation.code ?? '—'} (${formatQuantity(allocation.quantity, i18n.language)})`).join(', '),
          }}
          emptyText={t('chat.views.empty')}
        />
      </div>

      <UtilsIf condition={pending}>
        {() => (
          <Actions
            actions={[
              { tool: 'package_deliver', icon: 'lucide:truck', labelKey: 'chat.views.actions.deliver', args: { id: data.id } },
              { tool: 'package_update', icon: 'lucide:pencil', labelKey: 'common.actions.edit', args: { id: data.id } },
              { tool: 'package_delete', icon: 'lucide:trash-2', labelKey: 'common.actions.delete', color: 'red', args: { id: data.id } },
            ]}
          />
        )}
      </UtilsIf>
    </div>
  );
}

export function MeView({ data }: { data: Record<string, any> }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <KeyValues
        entries={[
          { label: t('fields.name'), value: data.name },
          { label: t('fields.email'), value: data.email },
          { label: t('chat.views.columns.role'), value: t(data.is_admin ? 'header.admin' : 'chat.views.member') },
        ]}
      />

      <Actions actions={[{ tool: 'password_change', icon: 'lucide:key-round', labelKey: 'chat.views.actions.changePassword', args: {} }]} />
    </div>
  );
}

export function LookupView({ data }: { data: Record<string, any> }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="text-gray-500 dark:text-gray-400">
        {t('chat.views.lookup', { kind: t(`enums.lookupKind.${data.kind}`), query: data.query })}
      </span>

      <span className="flex flex-wrap gap-1.5">
        <UtilsFor
          each={(data.candidates ?? []) as { id: number; label: string }[]}
          eachKey={({ item }) => item.id}
          empty={<span className="text-gray-500">{t('chat.views.empty')}</span>}
        >
          {({ item }) => (
            <Badge
              variant="outline"
              color="gray"
            >
              {`#${item.id} · ${item.label}`}
            </Badge>
          )}
        </UtilsFor>
      </span>
    </div>
  );
}

export function SuccessView({ data }: { data: Record<string, any> }) {
  return (
    <p className="text-sm text-gray-700 dark:text-gray-300">
      {data.summary}
    </p>
  );
}
