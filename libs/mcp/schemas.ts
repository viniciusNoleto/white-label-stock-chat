import 'server-only';

import { z } from 'zod';

export const QUANTITY_PATTERN = /^\d{1,11}(\.\d{1,4})?$/;

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const idSchema = z.coerce.number().int().positive();

export const quantitySchema = z.preprocess(
  value => typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim().replace(',', '.') : value,
  z.string().regex(QUANTITY_PATTERN, 'Quantidade decimal com até 4 casas, ex.: "2.5"').refine(value => Number(value) > 0, 'A quantidade deve ser maior que zero'),
);

export const nonNegativeQuantitySchema = z.preprocess(
  value => typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim().replace(',', '.') : value,
  z.string().regex(QUANTITY_PATTERN, 'Quantidade decimal com até 4 casas, ex.: "2.5"'),
);

export const MAX_ITEMS_BATCH = 500;

export const dateSchema = z.string().regex(DATE_PATTERN, 'Data no formato AAAA-MM-DD');

export const pageSchema = z.coerce.number().int().positive().optional();

export const perPageSchema = z.coerce.number().int().min(1).max(100).optional();

export const searchSchema = z.string().trim().max(255).optional();

export const WRITE_OFF_REASONS = ['expired', 'damaged', 'lost', 'other'] as const;

export const MOVEMENT_TYPES = ['entry', 'production', 'consumption', 'adjustment', 'transfer', 'delivery', 'write_off'] as const;

export const EXPIRATION_FILTERS = ['expired', 'expiring', 'valid'] as const;

export const PACKAGE_STATUSES = ['pending', 'delivered'] as const;

export const ADJUST_MODES = ['add', 'subtract', 'set'] as const;

export const SKU_PATTERN = '^[\\p{L}\\p{N}._\\-\\s]+$';

export const COLOR_PATTERN = '^#[0-9A-Fa-f]{6}$';

export const DEFAULT_PER_PAGE = 20;
