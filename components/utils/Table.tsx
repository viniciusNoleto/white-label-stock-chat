'use client';

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@iconify/react';
import { Pagination } from '@mantine/core';

import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from './If';
import { UtilsBoxLoader } from './BoxLoader';
import { FormButton, type FormButtonProps } from '../form/Button';

const HEADER_CELL = 'whitespace-nowrap border-b border-gray-300 bg-stone-50 px-5 py-3 text-[13px] font-medium text-gray-600 dark:border-neutral-700 dark:bg-neutral-950/40 dark:text-gray-400';

const BODY_CELL = 'whitespace-nowrap border-b border-gray-100 px-5 py-3 text-sm text-gray-900 transition-colors group-hover:bg-(--row-hover-solid) dark:border-neutral-800 dark:text-gray-100';

export type TableProps<T extends object, U extends Record<string, string>> = {
  title?: string;
  rows: T[];
  columns: U;
  loading?: boolean;
  emptyText?: string;
  alias?: React.ReactNode;
  rowKey?: TableRowKey<T>;
  actions?: TableActions<T>;
  renderCells?: TableRenderCells<T, U>;
} & (
  {
    lastPage: number;
    page: number;
    perPage: number;
    setPage: (page: number) => void;
  } | {
    lastPage?: never;
    page?: never;
    perPage?: never;
    setPage?: never;
  }
);

export function UtilsTable<T extends object, U extends Record<string, string>>({
  title = '',
  columns,
  rows,
  loading = false,
  emptyText,
  lastPage,
  page,
  alias,
  setPage,
  rowKey,
  actions,
  renderCells,
}: TableProps<T, U>) {
  const { t } = useTranslation();

  const showActions = useMemo(() => !!actions && (typeof actions === 'function' || actions.length > 0), [actions]);

  const _columns = useMemo(() => Object.entries(columns).map(([field, label]) => ({ field, label })), [columns]);

  const colCount = _columns.length + (showActions ? 1 : 0);

  return (
    <section className="flex flex-col">
      <UtilsIf condition={title || alias}>
        {() => (
          <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-gray-200 dark:border-neutral-800">
            <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {title}
            </span>

            {alias}
          </div>
        )}
      </UtilsIf>

      <div className="relative flex flex-col">
        <UtilsIf condition={loading}>
          {() => (
            <div className="absolute inset-0 z-10 grid place-items-center bg-white/70 dark:bg-neutral-900/70">
              <UtilsBoxLoader />
            </div>
          )}
        </UtilsIf>

        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <UtilsFor
                  each={_columns}
                  eachKey={({ item: column }) => column.field}
                >
                  {({ item: column }) => (
                    <th
                      scope="col"
                      className={HEADER_CELL}
                    >
                      {column.label}
                    </th>
                  )}
                </UtilsFor>

                <UtilsIf condition={showActions}>
                  {() => (
                    <th
                      scope="col"
                      className={`${HEADER_CELL} sticky right-0 z-1 border-l text-right dark:bg-neutral-950`}
                    >
                      {t('common.table.actionsColumn')}
                    </th>
                  )}
                </UtilsIf>
              </tr>
            </thead>

            <tbody>
              <UtilsFor
                each={rows}
                eachKey={({ item, index }) => rowKey?.({ item, index }) ?? index}
                empty={(
                  <tr>
                    <td
                      colSpan={colCount}
                      className="px-6 py-10"
                    >
                      <div className="flex flex-col items-center justify-center gap-3 text-center">
                        <span className="center-flex size-12 border border-dashed border-gray-300 text-gray-400 dark:border-neutral-700 dark:text-gray-500">
                          <Icon
                            icon="lucide:package-open"
                            className="size-5"
                          />
                        </span>

                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {emptyText ?? t('common.table.emptyDefault')}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              >
                {({ item: row, index: rowIdx }) => (
                  <tr className="group">
                    <UtilsFor
                      each={_columns}
                      eachKey={({ item: column }) => column.field}
                    >
                      {({ item: column }) => (
                        <td className={BODY_CELL}>
                          {renderCells?.[column.field] ? renderCells[column.field]!({ item: row, index: rowIdx }) : (row as any)[column.field]}
                        </td>
                      )}
                    </UtilsFor>

                    <UtilsIf condition={showActions}>
                      {() => (
                        <td className="sticky right-0 z-1 border-b border-l border-gray-100 bg-white px-3 py-2 transition-colors group-hover:bg-(--row-hover-solid) dark:border-neutral-800 dark:bg-neutral-900">
                          <div className="flex items-center justify-end gap-1.5">
                            <UtilsFor each={typeof actions === 'function' ? actions({ item: row, index: rowIdx }) : (actions || [])}>
                              {({ item: action }) => (
                                <FormButton
                                  {...action}
                                  variant={action.variant ?? 'default'}
                                  size="xs"
                                  aria-label={action.label}
                                  label={action.icon ? undefined : action.label}
                                  tooltip={action.label}
                                  onClick={() => action.onClick?.({ item: row, index: rowIdx })}
                                />
                              )}
                            </UtilsFor>
                          </div>
                        </td>
                      )}
                    </UtilsIf>
                  </tr>
                )}
              </UtilsFor>
            </tbody>
          </table>
        </div>

        <UtilsIf condition={!!(lastPage && lastPage > 1)}>
          {() => (
            <div className="flex justify-end border-t border-gray-200 px-4 py-3 dark:border-neutral-800">
              <Pagination
                size="sm"
                total={lastPage ?? 0}
                value={page ?? 1}
                onChange={value => setPage?.(value)}
                color="primary"
              />
            </div>
          )}
        </UtilsIf>
      </div>
    </section>
  );
}

type TableRenderCells<T extends object, U extends Record<string, string>> = Partial<Record<keyof U, (ctx: { item: T, index: number }) => React.ReactNode|string>>;

type TableRowKey<T extends object> = (ctx: { item: T, index: number }) => React.Key;

export type TableAction<T extends object> = Omit<FormButtonProps, 'onClick'> & {
  label?: string;
  icon?: string;
  onClick?: (ctx: { item: T, index: number }) => void;
}

type TableActions<T extends object> = TableAction<T>[] | ((ctx: { item: T, index: number }) => TableAction<T>[]);
