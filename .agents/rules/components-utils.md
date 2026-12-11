# Utilitários de JSX (`components/utils/`)

Substituem padrões soltos de JSX. `children`/`content` são sempre **render functions** (`() => ReactNode`), nunca JSX direto.

| Componente | Substitui | Uso |
|---|---|---|
| `UtilsIf` | `cond && <X />` e ternários | `condition` + `children`, **ou** `cases` (`[{ condition?, content }]`, sem `condition` = else). Nunca os dois juntos. |
| `UtilsFor` | `.map()` no JSX | `each`, `eachKey` (id; index só para primitivos), `empty` (fallback). |
| `UtilsCard` | `div` branca com borda/sombra | Já tem `bg-white p-6 rounded border shadow-sm`: não repita em `className`. `noPadding` remove o `p-6`. |
| `UtilsLoader` | Aba com query própria | Monta na primeira vez que `show` fica `true` e depois só esconde (`display: none`), sem desmontar nem refazer a query. Para conteúdo descartável, use `UtilsIf`. |

```tsx
<UtilsIf
  cases={[
    {
      condition: isLoading,
      content: () => <Loader />,
    },
    {
      content: () => <ItemsList items={items} />,
    },
  ]}
/>

<UtilsFor
  each={items}
  eachKey={({ item }) => item.id}
  empty={<p>{t('...empty')}</p>}
>
  {({ item }) => <ItemCard item={item} />}
</UtilsFor>

<UtilsLoader show={tab === 'fields'}>
  {() => <FieldsSection />}
</UtilsLoader>
```
