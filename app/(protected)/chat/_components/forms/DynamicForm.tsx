'use client';

import { useMemo } from 'react';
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
import type { FormField } from '@/src/shared/chat/forms';
import { buildFormSchema, emptyRow, toFormValues } from './schema';
import { RefSelect } from './RefSelect';

const SPAN: Record<number, string> = {
  4: 'col-span-12 sm:col-span-4',
  6: 'col-span-12 sm:col-span-6',
  12: 'col-span-12',
};

type DynamicFormProps = {
  fields: FormField[];
  values: Record<string, any>;
  submitLabel: string;
  loading?: boolean;
  warning?: string;
  onSubmit: (values: Record<string, any>) => void;
  onCancel: () => void;
};

export function DynamicForm({ fields, values, submitLabel, loading, warning, onSubmit, onCancel }: DynamicFormProps) {
  const { t } = useTranslation();

  const initialValues = useMemo(() => toFormValues(fields, values), [fields, values]);

  const formSchema = useMemo(() => buildFormSchema(fields, initialValues, t), [fields, initialValues, t]);

  const formValidatedFormState = useValidatedFormState(formSchema);

  const { validate: formValidate, state: formState } = formValidatedFormState;
  const formField = formValidatedFormState.field as (path: string) => any;
  const setFormValue = formValidatedFormState.setValue as (path: string, value: any) => void;

  async function submit() {
    if (!await formValidate()) return;

    onSubmit(formState);
  }

  function renderField(field: FormField, path: string, row?: Record<string, any>) {
    const label = t(field.labelKey ?? `fields.${field.name}`);
    const bind = formField(path) as any;

    switch (field.type) {
      case 'textarea':
        return (
          <FormTextarea
            label={label}
            autosize
            minRows={2}
            maxRows={6}
            required={field.required}
            {...bind}
          />
        );

      case 'password':
        return (
          <FormPassword
            label={label}
            autoComplete="new-password"
            required={field.required}
            {...bind}
          />
        );

      case 'date':
        return (
          <FormDatePicker
            label={label}
            required={field.required}
            {...bind}
          />
        );

      case 'color':
        return (
          <ColorInput
            label={label}
            format="hex"
            required={field.required}
            value={bind.value ?? ''}
            error={bind.error}
            onChange={value => bind.onChange(value.toUpperCase())}
            onBlur={bind.onValidate}
          />
        );

      case 'decimal':
        return (
          <FormTextInput
            label={label}
            inputMode="decimal"
            placeholder="0"
            required={field.required}
            {...bind}
          />
        );

      case 'integer':
        return (
          <FormNumberInput
            label={label}
            allowDecimal={false}
            min={field.min}
            max={field.max}
            required={field.required}
            {...bind}
            value={bind.value ?? ''}
            onChange={value => bind.onChange((value === '' ? null : value))}
          />
        );

      case 'switch':
        return (
          <FormSwitch
            label={label}
            {...bind}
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
              data={field.options.map(option => ({ value: option, label: t(`enums.${field.enumName}.${option}`) }))}
              {...bind}
              value={bind.value ?? ''}
            />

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
            required={field.required}
            {...bind}
          />
        );

      case 'repeater':
        return renderRepeater(field, path);

      default:
        return (
          <FormTextInput
            label={label}
            required={field.required}
            {...bind}
          />
        );
    }
  }

  function renderRepeater(field: Extract<FormField, { type: 'repeater' }>, path: string) {
    const rows: Record<string, any>[] = _get(formState, path) ?? [];
    const error = formField(path).error;

    return (
      <fieldset className="flex flex-col gap-3 border border-gray-200 p-4 dark:border-neutral-800">
        <legend className="px-1 text-sm font-medium">
          {t(`fields.${field.name}`)}
        </legend>

        <UtilsFor
          each={rows}
          empty={(
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('chat.forms.emptyRows')}
            </p>
         )}
        >
          {({ item: row, index }) => (
            <div className="flex items-start gap-2">
              <div className="form-grid flex-1">
                <UtilsFor
                  each={field.fields}
                  eachKey={({ item }) => item.name}
                >
                  {({ item: sub }) => (
                    <div className={SPAN[sub.span ?? 6]}>
                      {renderField(sub, `${path}.${index}.${sub.name}`, row)}
                    </div>
                 )}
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
      <div className="form-grid">
        <UtilsFor
          each={fields}
          eachKey={({ item }) => item.name}
        >
          {({ item }) => (
            <div className={SPAN[item.span ?? 12]}>
              {renderField(item, item.name)}
            </div>
         )}
        </UtilsFor>
      </div>

      <UtilsIf condition={!!warning}>
        {() => (
          <p className="border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {warning}
          </p>
       )}
      </UtilsIf>

      <div className="flex justify-end gap-2">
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
          leftIcon="lucide:check"
          loading={loading}
        >
          {submitLabel}
        </FormButton>
      </div>
    </Form>
  );
}
