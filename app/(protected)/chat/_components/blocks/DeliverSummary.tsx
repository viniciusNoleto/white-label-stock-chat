'use client';

import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { formatQuantity } from '@/src/utils/format';

type DeliverItem = {
  product_id: number;
  name: string;
  is_atomic: boolean;
  quantity: string;
  stock_quantity: string;
  unit: { abbreviation: string };
  allocations: { code: string; quantity: string }[];
};

export function deliveryShortage(items: DeliverItem[]) {
  return items.some(item => Number(item.stock_quantity) < Number(item.quantity));
}

export function DeliverSummary({ items }: { items: DeliverItem[] }) {
  const { t, i18n } = useTranslation();

  const pickList = (item: DeliverItem) => item.allocations.map(allocation => (item.is_atomic ? allocation.code : `${allocation.code} ×${Number(allocation.quantity)}`)).join(', ');

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1.5 bg-gray-50 p-3 dark:bg-neutral-800">
        <UtilsFor
          each={items}
          eachKey={({ item }) => item.product_id}
        >
          {({ item }) => (
            <li className="flex flex-col gap-1 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="truncate">
                  {`${formatQuantity(item.quantity, i18n.language, item.unit.abbreviation)} · ${item.name}`}
                </span>

                <Badge
                  variant="light"
                  color={Number(item.stock_quantity) >= Number(item.quantity) ? 'gray' : 'red'}
                >
                  {t('chat.blocks.deliver.inStock', { count: formatQuantity(item.stock_quantity, i18n.language) })}
                </Badge>
              </div>

              <span className="font-mono text-xs text-gray-500 dark:text-gray-400">
                {t('chat.blocks.deliver.pick', { codes: pickList(item) })}
              </span>
            </li>
          )}
        </UtilsFor>
      </ul>

      <UtilsIf condition={deliveryShortage(items)}>
        {() => (
          <p
            role="alert"
            className="text-sm text-red-600 dark:text-red-400"
          >
            {t('chat.blocks.deliver.shortage')}
          </p>
        )}
      </UtilsIf>
    </div>
  );
}
