# Padrões de JSX/TSX

Arquivos de componente são sempre `.tsx`.

## Formatação

1. **Mais de um atributo → um por linha**, com `>`/`/>` em linha própria. Um único atributo pode ficar na mesma linha.
2. **Texto em linha própria**, nunca colado na tag de abertura/fechamento.
3. **Linha em branco entre irmãos**; nunca logo após abrir ou antes de fechar o pai.

```tsx
<div className="flex flex-col gap-4">
  <h2>
    {t('admin.users.title')}
  </h2>

  <FormButton
    type="submit"
    loading={isPending}
  >
    {t('common.actions.save')}
  </FormButton>
</div>
```

## Textos (i18n)

- Nenhum texto de interface fixo no JSX/logic: use `t('chave')` (`useTranslation` de `react-i18next`).
- Chave nova vai nos três arquivos de `locales/` (`pt-br.ts`, `es-mx.ts`, `en-us.ts`), na mesma estrutura.
- Mensagens vindas da API: `resolveApiMessage(message, i18n.language)`.

## Renderização condicional e listas

Use `UtilsIf` / `UtilsFor` em vez de `&&`, ternário de JSX e `.map()` (`components-utils.md`).
