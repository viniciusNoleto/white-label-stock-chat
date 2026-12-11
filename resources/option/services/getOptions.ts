import { appClient } from '@/src/utils/appClient';
import type { QueryFnCtx } from '@/src/shared/types/tanstack';
import type { PayloadQuery } from '@/src/shared/types/api';
import type { OptionSource } from '@/src/shared/chat/forms';
import type { IOption } from '../models/Option';

export type GetOptionsServiceQuery = {
  search?: string;
  ids?: string[];
  product_id?: string;
};

export const GET_OPTIONS_KEY = (source: OptionSource, query: GetOptionsServiceQuery) => ['get-options', source, query.search ?? '', (query.ids ?? []).join(','), query.product_id ?? ''];

export function getOptionsService({ signal, source, query }: QueryFnCtx & PayloadQuery<GetOptionsServiceQuery> & { source: OptionSource }) {
  const params = new URLSearchParams();

  if (query?.search) params.set('search', query.search);
  if (query?.ids?.length) params.set('ids', query.ids.join(','));
  if (query?.product_id) params.set('product_id', query.product_id);

  const qs = params.toString();

  return appClient.get<IOption[]>(`/api/chat/options/${source}${qs ? `?${qs}` : ''}`, { signal });
}
