import type { PaginatedMeta, PaginatedResponse } from '@/src/shared/types/api';

export class Paginated<T> {
  items: T[];
  meta: PaginatedMeta;

  constructor(data: PaginatedResponse<T>) {
    this.items = data.items ?? [];
    this.meta = data.meta;
  }
}
