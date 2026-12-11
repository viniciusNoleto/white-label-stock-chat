import type { ApiMessage } from '@/shared/types/api';
import type { FormSpec } from './forms';

export type ViewKind =
  | 'dashboard'
  | 'stock'
  | 'items'
  | 'item'
  | 'products'
  | 'product'
  | 'units'
  | 'unit'
  | 'categories'
  | 'category'
  | 'storages'
  | 'storage'
  | 'movements'
  | 'movements_summary'
  | 'packages'
  | 'package'
  | 'me'
  | 'users'
  | 'registration_requests'
  | 'lookup'
  | 'success';

export type ToolInteraction = 'auto' | 'confirm' | 'form';

export type BlockError = {
  code: string;
  message: ApiMessage;
  requestId: string | null;
};

export type ConfirmLine = {
  field: string;
  value: string | number | boolean | null;
  enumName?: string;
};

export type ViewPayload = {
  view: ViewKind;
  data: Record<string, any>;
  paginated?: boolean;
};

export type FormPayload = {
  form: FormSpec;
  values: Record<string, any>;
  initial?: Record<string, any>;
  context?: Record<string, any>;
  locked?: string[];
  irreversible?: boolean;
  result?: ViewPayload;
  error?: BlockError;
};

export type ConfirmVariant = 'deliverPackage';

export type ConfirmPayload = {
  lines: ConfirmLine[];
  messageKey?: string;
  confirmLabelKey?: string;
  variant?: ConfirmVariant;
  context?: Record<string, any>;
  irreversible?: boolean;
  destructive?: boolean;
  editable?: boolean;
  result?: ViewPayload;
  error?: BlockError;
};

export type ChoicePayload = {
  question: string;
  options: string[];
  chosen?: string;
};

export type ErrorPayload = {
  error: BlockError;
};
