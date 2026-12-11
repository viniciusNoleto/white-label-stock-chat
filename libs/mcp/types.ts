import 'server-only';

import type { z } from 'zod';
import type { ApiMessage } from '@/shared/types/api';
import type { SupportedLocale } from '@/shared/constants/locale';
import type { ConfirmLine, ToolInteraction, ViewKind } from '@/shared/chat/blocks';
import type { FormSpec } from '@/shared/chat/forms';

export type ToolGroup =
  | 'dashboard'
  | 'stock'
  | 'products'
  | 'units'
  | 'categories'
  | 'storages'
  | 'deliveries'
  | 'audit'
  | 'account'
  | 'admin'
  | 'lookup';

export type ToolContext = {
  token: string;
  locale: SupportedLocale;
  isAdmin: boolean;
};

export type ToolErrorCode =
  | 'business_rule'
  | 'in_use'
  | 'conflict'
  | 'not_found'
  | 'forbidden'
  | 'unauthorized'
  | 'unavailable'
  | 'invalid_input';

export type ToolError = {
  code: ToolErrorCode;
  status: number;
  message: ApiMessage;
  requestId: string | null;
  retryAfter?: number | null;
};

export type ToolOutcome =
  | { ok: true; data: Record<string, any>; summary: string; requestId: string | null }
  | { ok: false; error: ToolError };

export type StockTool<S extends z.ZodRawShape = z.ZodRawShape> = {
  name: string;
  description: string;
  group: ToolGroup;
  interaction: ToolInteraction;
  input: S;
  admin?: boolean;
  readOnly?: boolean;
  destructive?: boolean;
  irreversible?: boolean;
  sensitive?: string[];
  view?: ViewKind;
  resultView?: ViewKind;
  paginated?: boolean;
  form?: FormSpec;
  partial?: boolean;
  prefill?: (ctx: ToolContext, args: Record<string, any>) => Promise<Record<string, any> | null>;
  subject?: (ctx: ToolContext, args: z.infer<z.ZodObject<S>>) => Promise<string | null>;
  describe?: (args: z.infer<z.ZodObject<S>>) => ConfirmLine[];
  run: (ctx: ToolContext, args: z.infer<z.ZodObject<S>>) => Promise<ToolOutcome>;
};

export function defineTool<S extends z.ZodRawShape>(tool: StockTool<S>): StockTool<S> {
  return tool;
}
