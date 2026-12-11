import * as yup from 'yup';
import type { TFunction } from 'i18next';
import type { FieldRule, FormField } from '@/src/shared/chat/forms';
import type { FormEnv } from './types';
import { isAtomicRef, todayISO } from './types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const COLOR = /^#[0-9A-Fa-f]{6}$/;

const MAX_DECIMALS = 4;

function emptyValue(field: FormField): any {
  if (field.type === 'switch') return field.defaultValue ?? false;
  if (field.type === 'repeater') return [];
  if (field.type === 'ref' && field.multiple) return [];
  if (field.type === 'enum') return field.defaultValue ?? null;
  if (field.type === 'decimal') return field.defaultValue ?? '';
  if (field.type === 'ref' || field.type === 'integer') return null;
  if (field.type === 'date' && field.defaultToday) return todayISO();
  if (field.type === 'color') return field.defaultValue ?? '';
  return '';
}

export function toFieldValue(field: FormField, value: any): any {
  if (value === undefined || value === null) return emptyValue(field);

  if (field.type === 'repeater') {
    return Array.isArray(value) ? value.map(row => Object.fromEntries(field.fields.map(sub => [sub.name, toFieldValue(sub, row?.[sub.name])]))) : [];
  }

  if (field.type === 'ref') return field.multiple ? (Array.isArray(value) ? value.map(String) : []) : String(value);
  if (field.type === 'switch') return !!value;
  if (field.type === 'integer') return Number(value);

  if (field.type === 'decimal') {
    const number = Number(String(value).replace(',', '.'));

    return value === '' || Number.isNaN(number) ? '' : number;
  }

  return String(value);
}

export function toFormValues(fields: FormField[], values: Record<string, any>) {
  return Object.fromEntries(fields.map(field => [field.name, toFieldValue(field, values?.[field.name])]));
}

export function emptyRow(fields: FormField[]) {
  return Object.fromEntries(fields.map(field => [field.name, emptyValue(field)]));
}

function message(field: FormField, rule: FieldRule, fallback: string, t: TFunction, params: Record<string, any> = {}): string {
  return String(t(field.messages?.[rule] ?? fallback, params));
}

const toNumberOrNull = (current: any, original: any) => (original === '' || original === null || Number.isNaN(current) ? null : current);

function fieldSchema(field: FormField, value: any, t: TFunction, env: FormEnv): yup.AnySchema {
  const required = message(field, 'required', 'chat.forms.validation.required', t);

  switch (field.type) {
    case 'switch':
      return yup.boolean().default(value);

    case 'integer': {
      let schema = yup.number().nullable().transform(toNumberOrNull).integer(message(field, 'integer', 'chat.forms.validation.integer', t)).default(value);
      if (field.min !== undefined) schema = schema.min(field.min, message(field, 'min', 'chat.forms.validation.min', t, { min: field.min }));
      if (field.max !== undefined) schema = schema.max(field.max, message(field, 'max', 'chat.forms.validation.max', t, { max: field.max }));
      return field.required ? schema.required(required) : schema;
    }

    case 'decimal': {
      let schema = yup.number()
        .nullable()
        .transform(toNumberOrNull)
        .default(value)
        .test('decimals', t('chat.forms.validation.decimal'), current => current == null || Number(current.toFixed(MAX_DECIMALS)) === current);

      if (field.min !== undefined) schema = schema.min(field.min, message(field, 'min', 'chat.forms.validation.min', t, { min: field.min }));
      if (field.positive) schema = schema.test('positive', message(field, 'positive', 'chat.forms.validation.positive', t), current => current == null || current > 0);

      if (field.atomicFrom) {
        const atomicFrom = field.atomicFrom;
        const atomic = (parent: any) => isAtomicRef(env.records, parent?.[atomicFrom]);

        schema = schema.test('integer', message(field, 'integer', 'chat.forms.validation.integer', t), function (current) {
          return current == null || !atomic(this.parent) || Number.isInteger(current);
        });

        if (field.atomicMax !== undefined) {
          const max = field.atomicMax;

          schema = schema.test('max', message(field, 'max', 'chat.forms.validation.batchMax', t, { count: max }), function (current) {
            return current == null || !atomic(this.parent) || current <= max;
          });
        }
      }

      return field.required ? schema.required(required) : schema;
    }

    case 'date': {
      let schema = yup.string().default(value).test('date', message(field, 'date', 'chat.forms.validation.date', t), current => !current || DATE.test(current));

      if (field.max === 'today') schema = schema.test('maxDate', message(field, 'maxDate', 'chat.forms.validation.dateFuture', t), current => !current || current <= todayISO());

      if (field.minField) {
        const minField = field.minField;

        schema = schema.test('minDate', message(field, 'minDate', 'chat.forms.validation.dateBeforeMin', t), function (current) {
          const min = this.parent?.[minField];

          return !current || !min || current >= min;
        });
      }

      return field.required ? schema.required(required) : schema;
    }

    case 'color': {
      const schema = yup.string().default(value).test('color', t('chat.forms.validation.color'), current => !current || COLOR.test(current));
      return field.required ? schema.required(required) : schema;
    }

    case 'enum': {
      const schema = yup.string().nullable().default(value).oneOf([...field.options, null], required);
      return field.required ? schema.required(required) : schema;
    }

    case 'ref': {
      if (field.multiple) {
        const schema = yup.array().of(yup.string().required()).default(value);
        return field.required ? schema.min(1, required) : schema;
      }

      const schema = yup.string().nullable().default(value);
      return field.required ? schema.required(required) : schema;
    }

    case 'repeater': {
      const row = yup.object(Object.fromEntries(field.fields.map(sub => [sub.name, fieldSchema(sub, emptyValue(sub), t, env)])));
      const schema = yup.array().of(row).default(value);
      return field.min ? schema.min(field.min, message(field, 'min', 'chat.forms.validation.minRows', t, { min: field.min })) : schema;
    }

    case 'password': {
      let schema = yup.string().default(value);
      if (field.min) schema = schema.min(field.min, t('chat.forms.validation.minLength', { min: field.min }));
      if (field.max) schema = schema.max(field.max, t('chat.forms.validation.maxLength', { max: field.max }));
      return field.required ? schema.required(required) : schema;
    }

    default: {
      let schema = yup.string().default(value ?? '').trim();
      if (field.max) schema = schema.max(field.max, message(field, 'max', 'chat.forms.validation.maxLength', t, { max: field.max, count: field.max }));
      if (field.pattern) schema = schema.test('pattern', message(field, 'pattern', 'chat.forms.validation.pattern', t), current => !current || new RegExp(field.pattern!, 'u').test(current));
      return field.required ? schema.required(required) : schema;
    }
  }
}

export function buildFormSchema(fields: FormField[], values: Record<string, any>, t: TFunction, env: FormEnv = { records: {}, context: {} }) {
  return yup.object(Object.fromEntries(fields.map(field => [field.name, fieldSchema(field, values[field.name], t, env)])));
}
