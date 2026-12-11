'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FormSelect } from '@/src/components/form/Select';
import { FormMultiSelect } from '@/src/components/form/MultiSelect';
import { UtilsIf } from '@/src/components/utils/If';
import { useDebouncedEffect } from '@/src/utils/hooks';
import { GET_OPTIONS_KEY, getOptionsService } from '@/src/resources/option/services/getOptions';
import type { IOption } from '@/src/resources/option/models/Option';
import type { OptionSource } from '@/src/shared/chat/forms';

type RefSelectProps = {
  source: OptionSource;
  multiple?: boolean;
  clearable?: boolean;
  productId?: string | null;
  label: string;
  description?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  value: string | string[] | null;
  optionLabel?: (record: Record<string, any>) => string;
  optionFilter?: (record: Record<string, any>) => boolean;
  exclude?: string[];
  onRecords?: (source: OptionSource, options: IOption[]) => void;
  onChange: (value: any) => void;
  onValidate?: () => void;
};

export function RefSelect({ source, multiple, clearable, productId, value, optionLabel, optionFilter, exclude, onRecords, onChange, onValidate, ...props }: RefSelectProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useDebouncedEffect(() => setDebouncedSearch(search), [search], 400);

  const ids = useMemo(() => (Array.isArray(value) ? value : value ? [value] : []), [value]);

  const { data: options = [], isFetching } = useQuery({
    queryKey: GET_OPTIONS_KEY(source, { search: debouncedSearch, ids, product_id: productId ?? undefined }),
    queryFn: ({ signal }) => getOptionsService({ signal, source, query: { search: debouncedSearch, ids, product_id: productId ?? undefined } }).then(res => res.data),
    keepPreviousData: true,
  });

  useEffect(() => {
    if (options.length) onRecords?.(source, options);
  }, [source, options, onRecords]);

  const data = useMemo(() => options
    .filter(option => ids.includes(option.value) || (!exclude?.includes(option.value) && (!optionFilter || !option.record || optionFilter(option.record))))
    .map(option => (optionLabel && option.record ? { ...option, label: optionLabel(option.record) } : option)), [options, ids, exclude, optionFilter, optionLabel]);

  return (
    <UtilsIf
      cases={[
        {
          condition: !!multiple,
          content: () => (
            <FormMultiSelect<IOption>
              {...props}
              data={data}
              valueField="value"
              labelField="label"
              value={(value as string[]) ?? []}
              onChange={onChange}
              onValidate={onValidate}
              searchable
              searchValue={search}
              onSearchChange={setSearch}
              nothingFoundMessage={isFetching ? '…' : '—'}
            />
          ),
        },
        {
          content: () => (
            <FormSelect<IOption>
              {...props}
              data={data}
              valueField="value"
              labelField="label"
              value={(value as string | null) ?? null}
              onChange={onChange}
              onValidate={onValidate}
              clearable={clearable ?? !props.required}
              searchable
              onSearchChange={setSearch}
              nothingFoundMessage={isFetching ? '…' : '—'}
            />
          ),
        },
      ]}
    />
  );
}
