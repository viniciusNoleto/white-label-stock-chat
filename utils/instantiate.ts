import type { AppApiResponse } from './appClient';

export type Instantiated<D, C> = D extends readonly unknown[] ? C[] : D extends null | undefined ? D : C;

export function instantiate<I, C>(Root: new (data: I) => C) {
  return <D extends I | I[] | null | undefined>(response: AppApiResponse<D>): AppApiResponse<Instantiated<D, C>> => {
    const { data } = response;

    if (Array.isArray(data)) return { ...response, data: data.map(item => new Root(item)) as Instantiated<D, C> };

    if (data === null || data === undefined) return response as AppApiResponse<Instantiated<D, C>>;

    return { ...response, data: new Root(data as I) as Instantiated<D, C> };
  };
}
