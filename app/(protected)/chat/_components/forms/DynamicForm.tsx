'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import _get from 'lodash-es/get';
import { ColorInput } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Form } from '@/src/components/form/Form';
import { FormButton } from '@/src/components/form/Button';
import { FormTextInput } from '@/src/components/form/TextInput';
import { FormTextarea } from '@/src/components/form/Textarea';
import { FormPassword } from '@/src/components/form/Password';
import { FormNumberInput } from '@/src/components/form/Number';
import { FormSwitch } from '@/src/components/form/Switch';
import { FormSegmentedControl } from '@/src/components/form/SegmentedControl';
import { FormDatePicker } from '@/src/components/form/DatePicker';
import { UtilsFor } from '@/src/components/utils/For';
import { UtilsIf } from '@/src/components/utils/If';
import { useValidatedFormState } from '@/src/utils/state';
import type { IOption } from '@/src/resources/option/models/Option';
import type { FormField, FormVariant, OptionSource } from '@/src/shared/chat/forms';
import { buildFormSchema, emptyRow, toFormValues } from './schema';
import { RefSelect } from './RefSelect';
import { FORM_VARIANTS } from './variants';
import { type FieldOverride, type FormRecords, type VariantEnv, isAtomicRef, recordKey, todayISO } from './types';

const SPAN: Record<number, string> = {
  4: 'col-span-12 sm:col-span-4',
  6: 'col-span-12 sm:col-span-6',
  8: 'col-span-12 sm:col-span-8',
  12: 'col-span-12',
};

const NO_OVERRIDE: FieldOverride = {};

const NO_CONTEXT: Record<string, any> = {};

const NO_LOCKED: string[] = [];

type DynamicFormProps = {
  fields: FormField[];
  values: Record<string, any>;
  context?: Record<string, any>;
  locked?: string[];
  variant?: FormVariant;
  submitLabel: string;
  submitIcon?: string;
  loading?: boolean;
  warning?: string;
  onSubmit: (values: Record<string, any>) => void;
  onCancel: () => void;
};

export function DynamicForm({ fields, values, context = NO_CONTEXT, locked = NO_LOCKED, variant, submitLabel, submitIcon = 'lucide:check', loading, warning, onSubmit, onCancel }: DynamicFormProps) {
  const { t, i18n } = useTranslation();

  const definition = variant ? FORM_VARIANTS[variant] : undefined;

  const [records, setRecords] = useState<FormRecords>({});

  const handleRecords = useCallback((source: OptionSource, options: IOption[]) => {
    setRecords((previous) => {
      const fresh = options.filter(option => option.record && previous[recordKey(source, option.value)] !== option.record);

      if (!fresh.length) return previous;

      return { ...previous, ...Object.fromEntries(fresh.map(option => [recordKey(source, option.value), option.record!])) };
    });
  }, []);

  const initialValues = useMemo(() => toFormValues(fields, values), [fields, values]);

  const formSchema = useMemo(() => {
    const env = { records, context, t };
    const base = buildFormSchema(fields, initialValues, t, env);

    return definition?.extendSchema ? definition.extendSchema(base, env) : base;
  }, [fields, initialValues, t, records, context, definition]);

  const formValidatedFormState = useValidatedFormState(formSchema);

  const { validate: formValidate, state: formState } = formValidatedFormState;
  const formField = formValidatedFormState.field as (path: string) => any;
  const setFormValue = formValidatedFormState.setValue as (path: string, value: any) => void;

  const env: VariantEnv = { state: formState, values, records, context, locked, setValue: setFormValue, t, language: i18n.language };

  const overrides = definition?.overrides?.(env) ?? {};

  const syncMemo = useRef<Record<string, any>>({});

  useEffect(() => {
    definition?.sync?.(env, syncMemo.current);
  });

  async function submit() {
    if (!await formValidate()) return;

    onSubmit(definition?.prepare ? definition.prepare(formState, env) : formState);
  }

  function renderField(field: FormField, path: string, row?: Record<string, any>) {
    const override = overrides[path] ?? NO_OVERRIDE;
    const isLocked = !row && locked.includes(field.name);
    const bind = formField(path) as any;
    const label = override.label ?? t(field.labelKey ?? `fields.${field.name}`);
    const placeholder = override.placeholder ?? (field.placeholderKey ? t(field.placeholderKey) : undefined);
    const disabled = isLocked || override.disabled;
    const description = isLocked && field.lockedDescriptionKey
      ? t(field.lockedDescriptionKey)
      : override.description ?? (field.descriptionKey ? t(field.descriptionKey) : undefined);

    switch (field.type) {
      case 'textarea':
        return (
          <FormTextarea
            label={label}
            description={description}
            placeholder={placeholder}
            autosize
            minRows={3}
            maxRows={8}
            disabled={disabled}
            required={field.required}
            {...bind}
          />
        );

      case 'password':
        return (
          <FormPassword
            label={label}
            description={description}
            autoComplete="new-password"
            required={field.required}
            {...bind}
          />
        );

      case 'date':
        return (
          <FormDatePicker
            label={label}
            description={description}
            max={field.max === 'today' ? todayISO() : undefined}
            min={field.minField ? _get(formState, field.minField) || undefined : undefined}
            disabled={disabled}
            required={field.required}
            {...bind}
          />
        );

      case 'color':
        return (
          <ColorInput
            label={label}
            description={description}
            placeholder={placeholder}
            format="hex"
            swatches={field.swatches}
            swatchesPerRow={8}
            disabled={disabled}
            required={field.required}
            value={bind.value ?? ''}
            error={bind.error}
            onChange={value => bind.onChange(value.toUpperCase())}
            onBlur={bind.onValidate}
          />
        );

      case 'decimal': {
        const atomic = !!field.atomicFrom && isAtomicRef(records, (row ?? formState)[field.atomicFrom]);

        return (
          <FormNumberInput
            label={label}
            description={description}
            placeholder={placeholder}
            min={field.min ?? (field.positive ? 0 : undefined)}
            allowNegative={false}
            allowDecimal={!atomic}
            decimalScale={4}
            decimalSeparator={i18n.language === 'pt-br' ? ',' : '.'}
            disabled={disabled}
            required={field.required}
            {...bind}
            value={bind.value ?? ''}
          />
        );
      }

      case 'integer':
        return (
          <FormNumberInput
            label={label}
            description={description}
            placeholder={placeholder}
            allowDecimal={false}
            allowNegative={false}
            min={field.min}
            max={field.max}
            disabled={disabled}
            required={field.required}
            {...bind}
            value={bind.value ?? ''}
            onChange={value => bind.onChange((value === '' ? null : value))}
          />
        );

      case 'switch':
        return (
          <UtilsIf
            cases={[
              {
                condition: !!field.segmented,
                content: () => (
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium">
                      {label}
                    </span>

                    <FormSegmentedControl
                      fullWidth
                      disabled={disabled}
                      data={[
                        { value: 'on', label: t(field.segmented!.onKey) },
                        { value: 'off', label: t(field.segmented!.offKey) },
                      ]}
                      value={bind.value ? 'on' : 'off'}
                      onChange={value => bind.onChange(value === 'on')}
                    />

                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {isLocked && field.lockedDescriptionKey ? t(field.lockedDescriptionKey) : t(bind.value ? field.segmented!.onDescriptionKey : field.segmented!.offDescriptionKey)}
                    </span>
                  </div>
                ),
              },
              {
                content: () => (
                  <FormSwitch
                    label={label}
                    description={description}
                    disabled={disabled}
                    {...bind}
                  />
                ),
              },
            ]}
          />
        );

      case 'enum':
        return (
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">
              {label}
            </span>

            <FormSegmentedControl
              fullWidth
              disabled={disabled}
              data={field.options.map(option => ({ value: option, label: t(`enums.${field.enumName}.${option}`) }))}
              {...bind}
              value={bind.value ?? ''}
            />

            <UtilsIf condition={!!description}>
              {() => (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {description}
                </span>
              )}
            </UtilsIf>

            <UtilsIf condition={!!bind.error}>
              {() => (
                <span className="text-xs text-red-600">
                  {bind.error}
                </span>
              )}
            </UtilsIf>
          </div>
        );

      case 'ref':
        return (
          <RefSelect
            source={field.source}
            multiple={field.multiple}
            clearable={field.clearable}
            productId={field.filterBy && row ? row[field.filterBy.field] : null}
            label={label}
            description={description}
            placeholder={placeholder}
            disabled={disabled}
            required={field.required}
            optionLabel={override.optionLabel}
            optionFilter={override.optionFilter}
            exclude={override.exclude}
            onRecords={handleRecords}
            {...bind}
          />
        );

      case 'repeater':
        return renderRepeater(field, path, description);

      default:
        return (
          <FormTextInput
            label={label}
            description={description}
            placeholder={placeholder}
            disabled={disabled}
            required={field.required}
            {...bind}
          />
        );
    }
  }

  function renderCell(field: FormField, path: string, defaultSpan: 4 | 6 | 8 | 12, row?: Record<string, any>) {
    const override = overrides[path] ?? NO_OVERRIDE;

    return (
      <UtilsIf condition={!override.hidden}>
        {() => (
          <div className={`flex flex-col gap-2 ${SPAN[field.span ?? defaultSpan]}`}>
            {renderField(field, path, row)}

            {override.after}
          </div>
        )}
      </UtilsIf>
    );
  }

  function renderRepeater(field: Extract<FormField, { type: 'repeater' }>, path: string, description?: React.ReactNode) {
    const rows: Record<string, any>[] = _get(formState, path) ?? [];
    const error = formField(path).error;

    return (
      <fieldset className="flex flex-col gap-3 border border-gray-200 p-4 dark:border-neutral-800">
        <legend className="px-1 text-sm font-medium">
          {t(field.labelKey ?? `fields.${field.name}`)}
        </legend>

        <UtilsIf condition={!!description}>
          {() => (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {description}
            </p>
          )}
        </UtilsIf>

        <UtilsFor
          each={rows}
          empty={(
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('chat.forms.emptyRows')}
            </p>
          )}
        >
          {({ item: row, index }) => (
            <div className="flex items-start gap-2 bg-gray-50 p-3 dark:bg-neutral-800/50">
              <div className="form-grid flex-1">
                <UtilsFor
                  each={field.fields}
                  eachKey={({ item }) => item.name}
                >
                  {({ item: sub }) => renderCell(sub, `${path}.${index}.${sub.name}`, 6, row)}
                </UtilsFor>
              </div>

              <FormButton
                variant="subtle"
                color="red"
                icon="lucide:trash-2"
                tooltip={t('chat.forms.removeRow')}
                className="mt-6 px-2!"
                onClick={() => setFormValue(path, rows.filter((_, rowIndex) => rowIndex !== index))}
              />
            </div>
          )}
        </UtilsFor>

        <UtilsIf condition={!!error}>
          {() => (
            <span className="text-xs text-red-600">
              {error}
            </span>
          )}
        </UtilsIf>

        <div>
          <FormButton
            variant="default"
            size="xs"
            leftIcon="lucide:plus"
            onClick={() => setFormValue(path, [...rows, emptyRow(field.fields)])}
          >
            {t('chat.forms.addRow')}
          </FormButton>
        </div>
      </fieldset>
    );
  }

  return (
    <Form
      onSubmit={submit}
      className="flex flex-col gap-5"
    >
      {definition?.before?.(env)}

      <div className="form-grid">
        <UtilsFor
          each={fields}
          eachKey={({ item }) => item.name}
        >
          {({ item }) => renderCell(item, item.name, 12)}
        </UtilsFor>
      </div>

      <UtilsIf condition={!!warning}>
        {() => (
          <p className="border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {warning}
          </p>
        )}
      </UtilsIf>

      <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-neutral-800">
        <FormButton
          variant="subtle"
          color="gray"
          disabled={loading}
          onClick={onCancel}
        >
          {t('common.actions.cancel')}
        </FormButton>

        <FormButton
          type="submit"
          color="primary"
          leftIcon={submitIcon}
          loading={loading}
        >
          {submitLabel}
        </FormButton>
      </div>
    </Form>
  );
}
