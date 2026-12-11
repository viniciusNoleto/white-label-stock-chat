# Componentes de formulário (`components/form/`)

Wrappers sobre o Mantine que **divergem dele**:

- `onChange` recebe o **valor já extraído** (string, number, boolean, data...), nunca o evento.
- Todos aceitam `onValidate`, chamado no change/blur, que dispara a validação do campo no `useValidatedFormState` (`resources-logic.md`).
- Por isso o uso padrão é o spread `{...xField('campo')}`, que entrega `value`, `onChange`, `error` e `onValidate`. O `required` é passado à parte: é só visual, quem valida é o Yup.

## Componentes

| Componente | Particularidade |
|---|---|
| `Form` | `onSubmit` sem parâmetros (o `preventDefault` já é feito). Use em todo formulário; o botão de envio precisa de `type="submit"`. |
| `FormTextInput`, `FormPassword`, `FormTextarea` | `onChange(value: string)`. |
| `FormNumberInput` | `onChange(value: number)`. |
| `FormMaskInput` | `mask` com os tokens do Mantine (`9` dígito, `a` letra, `A` maiúscula, `*` letra ou dígito). `value`/`onChange(value: string)` usam só os caracteres digitados, sem os fixos da máscara. Já gera o placeholder (`999.999.999-99` → `___.___.___-__`): não o passe. Formatar/validar fora do input: `shared/utils/mask.ts`. |
| `FormSwitch` | `value: boolean` (vira `checked`), `onChange(value: boolean)`. Schema: `yup.boolean()`. |
| `FormSelect`, `FormMultiSelect` | `data` no formato do Mantine **ou** array de objetos com `valueField` + `labelField`. |
| `FormSegmentedControl` | `onChange(value: string)`. |
| `FormDatePicker` | `type` `single` (padrão), `multiple` ou `range` (valor `[DateValue, DateValue]`). Já define formato `DD/MM/YYYY`, placeholder e `clearable`: não os passe. |
| `FormDateTimePicker` | Input `datetime-local`, valor string. |
| `FormAutocomplete` | Busca remota: `onComplete(term)` com debounce de 500 ms dispara a query; `onChange` recebe o **value** da opção, não o texto. O texto do input é interno: não controle `value`. |
| `FormButton` | `label`, `tooltip`, ícones Iconify (`icon`, `leftIcon`, `rightIcon`, ex.: `'lucide:plus'`). Use quando precisar de tooltip/ícone; senão, `Button` do Mantine. |

```tsx
<Form
  onSubmit={createListField}
  className="flex flex-col gap-4"
>
  <div className="form-grid">
    <FormTextInput
      label={t('admin.settings.fields.form.label')}
      {...listFieldField('label')}
      required
      className="col-span-12"
    />

    <FormSelect
      label={t('admin.settings.fields.form.list')}
      data={internalLists}
      valueField="id"
      labelField="name"
      {...listFieldField('internal_list_id')}
      className="col-span-12"
    />
  </div>

  <FormButton
    type="submit"
    loading={createListFieldIsPending}
  >
    {t('common.actions.save')}
  </FormButton>
</Form>
```

## Layout dos campos

- Campos em grid usam `className="form-grid"` (`grid-cols-12`, em `app/globals.css`). Nunca crie grids próprias nem mude as colunas: a responsividade vem só do span de cada filho, sempre declarado (inclusive `col-span-12`).
- Formulário pequeno (modal `md`/`lg`): um campo por linha, todos `col-span-12`.
- Lado a lado (`col-span-12 sm:col-span-6`) só em formulários grandes (modal `xl`) ou campos curtos e relacionados de um item repetido. Textarea e blocos: sempre `col-span-12`.
- Campos definidos em runtime (`DynamicRecordFields`): `form-flex` no container, `form-flex-half` / `form-flex-full` nos itens. Não use `form-flex` em formulários estáticos.
