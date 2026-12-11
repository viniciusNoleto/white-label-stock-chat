import * as yup from 'yup';
import type { TFunction } from 'i18next';
import type { FormField } from '@/src/shared/chat/forms';

const QUANTITY = /^\d{1,11}([.,]\d{1,4})?$/;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const COLOR = /^#[0-9A-Fa-f]{6}$/;

function emptyValue(field: FormField): any {
  if (field.type === 'switch') return false;
  if (field.type === 'repeater') return [];
  if (field.type === 'ref' && field.multiple) return [];
  if (field.type === 'ref' || field.type === 'integer' || field.type === 'enum') return null;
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
  if (field.type === 'decimal') return String(Number(value)) === 'NaN' ? String(value) : String(Number(value));

  return String(value);
}

export function toFormValues(fields: FormField[], values: Record<string, any>) {
  return Object.fromEntries(fields.map(field => [field.name, toFieldValue(field, values?.[field.name])]));
}

export function emptyRow(fields: FormField[]) {
  return Object.fromEntries(fields.map(field => [field.name, emptyValue(field)]));
}

function fieldSchema(field: FormField, value: any, t: TFunction): yup.AnySchema {
  const required = t('chat.forms.validation.required');

  switch (field.type) {
    case 'switch':
      return yup.boolean().default(value);

    case 'integer': {
      let schema = yup.number().nullable().transform((current, original) => (original === '' || Number.isNaN(current) ? null : current)).integer(t('chat.forms.validation.integer')).default(value);
      if (field.min !== undefined) schema = schema.min(field.min, t('chat.forms.validation.min', { min: field.min }));
      if (field.max !== undefined) schema = schema.max(field.max, t('chat.forms.validation.max', { max: field.max }));
      return field.required ? schema.required(required) : schema;
    }

    case 'decimal': {
      let schema = yup.string().default(value).trim().test('decimal', t('chat.forms.validation.decimal'), current => !current || QUANTITY.test(current));
      if (field.positive) schema = schema.test('positive', t('chat.forms.validation.positive'), current => !current || Number(current.replace(',', '.')) > 0);
      return field.required ? schema.required(required) : schema;
    }

    case 'date': {
      const schema = yup.string().default(value).test('date', t('chat.forms.validation.date'), current => !current || DATE.test(current));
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
      const row = yup.object(Object.fromEntries(field.fields.map(sub => [sub.name, fieldSchema(sub, emptyValue(sub), t)])));
      const schema = yup.array().of(row).default(value);
      return field.min ? schema.min(field.min, t('chat.forms.validation.minRows', { min: field.min })) : schema;
    }

    case 'password': {
      let schema = yup.string().default(value);
      if (field.min) schema = schema.min(field.min, t('chat.forms.validation.minLength', { min: field.min }));
      if (field.max) schema = schema.max(field.max, t('chat.forms.validation.maxLength', { max: field.max }));
      return field.required ? schema.required(required) : schema;
    }

    default: {
      let schema = yup.string().default(value ?? '').trim();
      if (field.max) schema = schema.max(field.max, t('chat.forms.validation.maxLength', { max: field.max }));
      if (field.pattern) schema = schema.test('pattern', t('chat.forms.validation.pattern'), current => !current || new RegExp(field.pattern!, 'u').test(current));
      return field.required ? schema.required(required) : schema;
    }
  }
}

export function buildFormSchema(fields: FormField[], values: Record<string, any>, t: TFunction) {
  return yup.object(Object.fromEntries(fields.map(field => [field.name, fieldSchema(field, values[field.name], t)])));
}
