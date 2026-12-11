// @vitest-environment node
import { describe, expect, it } from 'vitest';
import enUS from '@/locales/en-us';
import ptBR from '@/locales/pt-br';
import esMX from '@/locales/es-mx';
import { STOCK_TOOLS } from '@/libs/mcp/catalog';
import { ADJUST_MODES, EXPIRATION_FILTERS, MOVEMENT_TYPES, PACKAGE_STATUSES, WRITE_OFF_REASONS } from '@/libs/mcp/schemas';
import { LOOKUP_KINDS } from '@/libs/mcp/tools/lookup';
import type { FormField } from '@/shared/chat/forms';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];

  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

function get(locale: Record<string, any>, path: string) {
  return path.split('.').reduce<any>((node, key) => node?.[key], locale);
}

function formFields(fields: FormField[]): FormField[] {
  return fields.flatMap(field => (field.type === 'repeater' ? [field, ...formFields(field.fields)] : [field]));
}

const LOCALES = { 'pt-br': ptBR, 'es-mx': esMX, 'en-us': enUS };

describe.each(Object.entries(LOCALES))('locale %s', (_, locale) => {
  it('tem exatamente as mesmas chaves do en-us', () => {
    expect(keys(locale).sort()).toEqual(keys(enUS).sort());
  });

  it('nomeia todas as ferramentas do catálogo e a pergunta de escolha', () => {
    const missing = [...STOCK_TOOLS.map(tool => tool.name), 'ui_ask_choice'].filter(name => !get(locale, `tools.${name}`));

    expect(missing).toEqual([]);
  });

  it('rotula todos os campos de formulário e linhas de confirmação', () => {
    const names = STOCK_TOOLS.flatMap(tool => formFields(tool.form?.fields ?? []).map(field => field.labelKey ?? `fields.${field.name}`));
    const confirmFields = STOCK_TOOLS.flatMap(tool => (tool.describe ? tool.describe({ id: 1, mode: 'add', quantity: '1', reason: 'expired' } as any).map(line => `fields.${line.field}`) : []));

    expect([...names, ...confirmFields].filter(key => !get(locale, key))).toEqual([]);
  });

  it('traduz todos os valores de enum', () => {
    const expected = [
      ...WRITE_OFF_REASONS.map(value => `enums.writeOffReason.${value}`),
      ...ADJUST_MODES.map(value => `enums.adjustMode.${value}`),
      ...MOVEMENT_TYPES.map(value => `enums.movementType.${value}`),
      ...EXPIRATION_FILTERS.map(value => `enums.expiration.${value}`),
      ...PACKAGE_STATUSES.map(value => `enums.packageStatus.${value}`),
      ...LOOKUP_KINDS.map(value => `enums.lookupKind.${value}`),
    ];

    expect(expected.filter(key => !get(locale, key))).toEqual([]);
  });
});
