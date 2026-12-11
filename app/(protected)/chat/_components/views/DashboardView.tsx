'use client';

import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsTable } from '@/src/components/utils/Table';
import { formatDate, formatQuantity } from '@/src/utils/format';
import { StatTile } from './StatTile';

export function DashboardView({ data }: { data: Record<string, any> }) {
  const { t, i18n } = useTranslation();

  const { stock, deliveries, losses, activity = [], restock = [], expiration_alerts: alerts = [], top_delivered: topDelivered = [] } = data;
  const peak = Math.max(1, ...activity.map((day: any) => Math.max(day.inflow, day.outflow, day.losses)));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {t('chat.views.dashboard.period', { from: formatDate(data.period?.from, i18n.language), to: formatDate(data.period?.to, i18n.language) })}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon="lucide:box"
          label={t('chat.views.dashboard.productsInStock')}
          value={`${stock.products_in_stock}/${stock.products_count}`}
          hint={t('chat.views.dashboard.items', { count: stock.items_count })}
        />

        <StatTile
          icon="lucide:calendar-x"
          tone={stock.expired_items_count ? 'danger' : 'default'}
          label={t('chat.views.dashboard.expired')}
          value={stock.expired_items_count}
          hint={t('chat.views.dashboard.expiring', { count: stock.expiring_items_count })}
        />

        <StatTile
          icon="lucide:truck"
          tone={deliveries.pending_with_expired_items_count ? 'warning' : 'default'}
          label={t('chat.views.dashboard.pendingDeliveries')}
          value={deliveries.pending_count}
          hint={t('chat.views.dashboard.delivered', { count: deliveries.delivered_count, previous: deliveries.delivered_previous_count })}
        />

        <StatTile
          icon="lucide:trash-2"
          tone={losses.movements_count ? 'warning' : 'default'}
          label={t('chat.views.dashboard.losses')}
          value={losses.movements_count}
          hint={t('chat.views.dashboard.previous', { count: losses.previous_movements_count })}
        />
      </div>

      <div className="border border-gray-200 p-4 dark:border-neutral-800">
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-gray-600 dark:text-gray-400">
          <span className="font-medium text-gray-900 dark:text-gray-100">
            {t('chat.views.dashboard.activity')}
          </span>

          <span className="flex items-center gap-1.5">
            <span className="size-2.5 bg-primary-500" />

            {t('chat.views.dashboard.inflow')}
          </span>

          <span className="flex items-center gap-1.5">
            <span className="size-2.5 bg-tertiary-500" />

            {t('chat.views.dashboard.outflow')}
          </span>

          <span className="flex items-center gap-1.5">
            <span className="size-2.5 bg-red-500" />

            {t('chat.views.dashboard.lossesShort')}
          </span>
        </div>

        <div className="flex h-28 items-end gap-1 overflow-x-auto">
          <UtilsFor
            each={activity as any[]}
            eachKey={({ item }) => item.date}
          >
            {({ item }) => (
              <div
                title={`${formatDate(item.date, i18n.language)} · ${item.inflow} / ${item.outflow} / ${item.losses}`}
                className="flex h-full min-w-3 flex-1 items-end gap-px"
              >
                <span
                  className="flex-1 bg-primary-500"
                  style={{ height: `${(item.inflow / peak) * 100}%` }}
                />

                <span
                  className="flex-1 bg-tertiary-500"
                  style={{ height: `${(item.outflow / peak) * 100}%` }}
                />

                <span
                  className="flex-1 bg-red-500"
                  style={{ height: `${(item.losses / peak) * 100}%` }}
                />
              </div>
            )}
          </UtilsFor>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="border border-gray-200 dark:border-neutral-800">
          <UtilsTable
            title={t('chat.views.dashboard.restock')}
            rows={restock as any[]}
            rowKey={({ item }) => item.product_id}
            columns={{ product_name: t('fields.product_id'), free_quantity: t('chat.views.columns.free'), coverage_days: t('chat.views.columns.coverage') }}
            renderCells={{
              free_quantity: ({ item }) => formatQuantity(item.free_quantity, i18n.language, item.unit_abbreviation),
              coverage_days: ({ item }) => t('chat.views.days', { count: Math.round(Number(item.coverage_days) * 10) / 10 }),
            }}
            emptyText={t('chat.views.dashboard.noRestock')}
          />
        </div>

        <div className="border border-gray-200 dark:border-neutral-800">
          <UtilsTable
            title={t('chat.views.dashboard.alerts')}
            rows={alerts as any[]}
            rowKey={({ item }) => item.product_id}
            columns={{ product_name: t('fields.product_id'), expired_quantity: t('chat.views.columns.expired'), expiring_quantity: t('chat.views.columns.expiring'), next_expires_at: t('chat.views.columns.nextExpiration') }}
            renderCells={{
              expired_quantity: ({ item }) => formatQuantity(item.expired_quantity, i18n.language, item.unit_abbreviation),
              expiring_quantity: ({ item }) => formatQuantity(item.expiring_quantity, i18n.language, item.unit_abbreviation),
              next_expires_at: ({ item }) => formatDate(item.next_expires_at, i18n.language),
            }}
            emptyText={t('chat.views.dashboard.noAlerts')}
          />
        </div>

        <div className="border border-gray-200 dark:border-neutral-800">
          <UtilsTable
            title={t('chat.views.dashboard.topLosses')}
            rows={(losses.top_products ?? []) as any[]}
            rowKey={({ item }) => `${item.product_id}-${item.product_name}`}
            columns={{ product_name: t('fields.product_id'), quantity: t('fields.quantity'), movements_count: t('chat.views.columns.movements') }}
            renderCells={{ quantity: ({ item }) => formatQuantity(item.quantity, i18n.language, item.unit_abbreviation) }}
            emptyText={t('chat.views.dashboard.noLosses')}
          />
        </div>

        <div className="border border-gray-200 dark:border-neutral-800">
          <UtilsTable
            title={t('chat.views.dashboard.topDelivered')}
            rows={topDelivered as any[]}
            rowKey={({ item }) => `${item.product_id}-${item.product_name}`}
            columns={{ product_name: t('fields.product_id'), quantity: t('fields.quantity'), packages_count: t('chat.views.columns.packages') }}
            renderCells={{ quantity: ({ item }) => formatQuantity(item.quantity, i18n.language, item.unit_abbreviation) }}
            emptyText={t('chat.views.dashboard.noDeliveries')}
          />
        </div>
      </div>
    </div>
  );
}
