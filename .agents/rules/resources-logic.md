# Logics — ações do usuário (`resources/{módulo}/logics/{Acao}.tsx`)

Toda ação (criar, editar, excluir, aprovar, exportar...) é um arquivo em `logics/`, que exporta:

1. `use{Acao}LogicData(params)` — estado, schema, mutation e helpers. Não conhece o componente.
2. `{Acao}LogicComponent({ logicData, ...props })` — a UI. Não tem mutation própria.

A tela (view/section) instancia o hook, abre o modal e renderiza o componente.

## Nomes

| Elemento | Exemplo |
|---|---|
| Arquivo | `CreateListField.tsx` |
| Hook / componente | `useCreateListFieldLogicData` / `CreateListFieldLogicComponent` |
| Retornos do hook | prefixados pela ação: `createListFieldValidatedFormState`, `createListFieldMutation`, `createListFieldReset` |
| Props do componente | inline; `logicData: ReturnType<typeof useCreateListFieldLogicData>` (nunca retipar) |
| Desestruturação no componente | com prefixo: `isPending: createListFieldIsPending` (evita colisão quando há várias logics na tela) |

## Mutation e notificações

- `onSuccess` e `onError` ficam no hook.
- Toda mensagem da API é i18n (`{ 'pt-br', 'es-mx', 'en-us' }`): mostre com `resolveApiMessage(message, i18n.language)`. Textos fixos vêm de `t()` (`tsx-patterns.md`).

```tsx
const { t, i18n } = useTranslation();

const deleteListFieldMutation = useMutation({
  mutationFn: () => deleteListFieldService({ fieldId }),
  onSuccess: (res) => {
    notifications.show({ message: resolveApiMessage(res.message, i18n.language), color: 'green' });
    onSuccess();
  },
  onError: (err: any) => {
    notifications.show({
      title: t('common.notifications.errorTitle'),
      message: err?.message ? resolveApiMessage(err.message, i18n.language) : t('admin.settings.fields.notifications.deleteError'),
      color: 'red',
    });
  },
});
```

Ação de confirmação (excluir, rejeitar): o componente mostra o texto e os botões Cancelar (`variant="subtle" color="gray"`, `disabled` durante o envio) e confirmar (`color="red"` para destrutivas, `loading={...IsPending}`).

## Formulário — `useValidatedFormState` (`utils/state.ts`)

- Schema Yup no hook com `useMemo(..., [t])`, mensagens via `t()`, `.default()` em todo campo.
- Desestruture com prefixo, nunca `state`/`field`/`validate` soltos.
- Valide no submit do componente, **antes** do `mutate()`; nunca dentro do `mutationFn`.
- Limpar campo de texto: `setValue(path, '')`, nunca `undefined` (quebra o input controlado).

| Retorno | Uso |
|---|---|
| `state` | Objeto do formulário, lido no `mutationFn`. |
| `field(path)` | Spread no input: `value`, `onChange`, `error`, `onValidate` (`components-form.md`). |
| `setValue(path, value)` / `setState` / `setErrors` | Escrita imperativa. |
| `validate()` | `Promise<boolean>`. |

```tsx
export function useCreateListFieldLogicData({ onSuccess }: { onSuccess: () => void }) {
  const { t, i18n } = useTranslation();

  const createListFieldSchema = useMemo(() => yup.object({
    label: yup.string().default('').required(t('admin.settings.fields.validation.labelRequired')),
    required: yup.boolean().default(false),
  }), [t]);

  const createListFieldValidatedFormState = useValidatedFormState(createListFieldSchema);

  const createListFieldMutation = useMutation({
    mutationFn: () => createListFieldService({ body: createListFieldValidatedFormState.state }),
    // onSuccess / onError como acima
  });

  function createListFieldReset() {
    createListFieldValidatedFormState.setState(createListFieldSchema.getDefault());
    createListFieldValidatedFormState.setErrors({});
  }

  return { createListFieldValidatedFormState, createListFieldMutation, createListFieldReset };
}

export function CreateListFieldLogicComponent({ logicData, onCancel }: { logicData: ReturnType<typeof useCreateListFieldLogicData>; onCancel: () => void }) {
  const {
    createListFieldValidatedFormState: { field: listFieldField, validate: validateListField },
    createListFieldMutation: { mutate: createListFieldMutate, isPending: createListFieldIsPending },
  } = logicData;

  async function createListField() {
    if (!await validateListField()) return;

    createListFieldMutate();
  }

  return (
    <Form onSubmit={createListField}>
      {/* campos + Cancelar / Salvar (type="submit") */}
    </Form>
  );
}
```

## Consumo na tela

- Create: chame `{acao}Reset()` antes de abrir o modal.
- Update: o hook recebe o id em edição; antes de abrir o modal, `{acao}ValidatedFormState.setState(item)` pré-preenche o formulário.
- `onSuccess` passado pela tela faz `refetch()` da query e fecha o modal.

```tsx
const createListFieldLogicData = useCreateListFieldLogicData({
  onSuccess: () => {
    fieldsRefetch();
    setCreateOpen(false);
  },
});

function openCreate() {
  createListFieldLogicData.createListFieldReset();
  setCreateOpen(true);
}
```
