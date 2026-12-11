import 'server-only';

import { cache } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { MESSAGES } from '@/libs/api';
import { instantiate, type Instantiated } from '@/src/utils/instantiate';
import type { AppApiResponse } from '@/src/utils/appClient';

export const getQueryClient = cache(() => new QueryClient());

type RootInput<D> = D extends readonly (infer I)[] ? I : NonNullable<D>;

export function toQueryResponse<D, C = never>(data: D, Root?: new (data: RootInput<D>) => C): AppApiResponse<[C] extends [never] ? D : Instantiated<D, C>> {
  const response: AppApiResponse<unknown> = { success: data !== null && data !== undefined, message: MESSAGES.operationOk, data };
  const result = Root ? instantiate(Root as new (data: unknown) => C)(response) : response;

  // Uma serialização no fim, depois de instanciar tudo: datas viram ISO (como na rota) e instâncias de
  // classe viram objeto simples, único formato aceito na hidratação Server → Client Component.
  return { ...result, data: JSON.parse(JSON.stringify(result.data ?? null)) };
}
