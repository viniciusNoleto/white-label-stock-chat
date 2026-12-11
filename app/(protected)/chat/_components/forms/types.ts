import type { ReactNode } from 'react';
import type { ObjectSchema } from 'yup';
import type { TFunction } from 'i18next';
import type { OptionSource } from '@/src/shared/chat/forms';

export type FormRecords = Record<string, Record<string, any>>;

export type FormEnv = {
  records: FormRecords;
  context: Record<string, any>;
};

export type FieldOverride = {
  label?: string;
  description?: ReactNode;
  placeholder?: string;
  hidden?: boolean;
  disabled?: boolean;
  optionLabel?: (record: Record<string, any>) => string;
  optionFilter?: (record: Record<string, any>) => boolean;
  exclude?: string[];
  after?: ReactNode;
};

export type VariantEnv = FormEnv & {
  state: Record<string, any>;
  values: Record<string, any>;
  locked: string[];
  setValue: (path: string, value: any) => void;
  t: TFunction;
  language: string;
};

export type FormVariantDefinition = {
  overrides?: (env: VariantEnv) => Record<string, FieldOverride>;
  before?: (env: VariantEnv) => ReactNode;
  extendSchema?: (schema: ObjectSchema<any>, env: FormEnv & { t: TFunction }) => ObjectSchema<any>;
  sync?: (env: VariantEnv, memo: Record<string, any>) => void;
  prepare?: (state: Record<string, any>, env: VariantEnv) => Record<string, any>;
};

export const recordKey = (source: OptionSource, id: unknown) => `${source}:${id}`;

export function refRecord(records: FormRecords, source: OptionSource, id: unknown) {
  return id === null || id === undefined || id === '' ? null : records[recordKey(source, id)] ?? null;
}

export function isAtomicRef(records: FormRecords, productId: unknown) {
  return !!refRecord(records, 'products', productId)?.is_atomic;
}

type StockAmounts = { stock_quantity?: string; reserved_quantity?: string; expired_quantity?: string };

// Livre = estoque − reservado − vencido (a API não usa vencidos nem o que está separado em pacote).
export function freeStock(amounts: StockAmounts, ownQuantity = 0) {
  return Math.max(0, Number(amounts.stock_quantity ?? 0) - Number(amounts.reserved_quantity ?? 0) - Number(amounts.expired_quantity ?? 0) + ownQuantity);
}

// Quanto dá para produzir com o estoque livre da receita; atômico só em unidades inteiras, sem receita não há limite.
export function maxProducible(product: Record<string, any>): number | null {
  const components: any[] = product.components ?? [];

  if (!components.length) return null;

  const max = Math.min(...components.map(component => freeStock(component) / Number(component.quantity_required)));

  return product.is_atomic ? Math.floor(max + 1e-9) : Math.floor(max * 10_000) / 10_000;
}

export function roundQuantity(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

export function todayISO(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDaysISO(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
