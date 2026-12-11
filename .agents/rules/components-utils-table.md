# Tabela — `UtilsTable`

`import { UtilsTable, UtilsTableDragHandle } from '@/src/components/utils/Table';`

Use sempre para dados tabulares (nunca `<table>` manual). Já trata loading (`LoadingOverlay`), vazio (`emptyText`) e tooltip das ações.

## Props

| Prop | Uso |
|---|---|
| `rows`, `rowKey` | Dados e chave estável (`({ item }) => item.id`). |
| `columns` | `{ campo: 'Rótulo' }`. Define quais colunas aparecem e em que ordem. |
| `renderCells` | `{ campo: ({ item, index }) => ReactNode }` — só as células listadas; as demais mostram o valor bruto. |
| `actions` | Array (ou função por linha) de props do `FormButton` + `onClick({ item, index })`. |
| `title`, `alias` | Título e slot à direita dele (botões). |
| `loading`, `emptyText`, `showRowNumber` | — |
| `page`, `lastPage`, `perPage`, `setPage` (+ `perPageOptions`, `setPerPage`, `paginationPosition`) | Paginação: os quatro primeiros vêm **todos juntos ou nenhum**. `setPage` sempre seguido de `refetch()` (`paginated-list.md`). |

## Regras

- Botões de ação de linha: sempre `variant: 'outline'`, com `tooltip`/`label`. A coluna `actions` é centralizada pelo componente; se renderizar botões manualmente nela, use `justify-center`.

```tsx
<UtilsTable
  rows={fields}
  rowKey={({ item }) => item.id}
  columns={{ label: t('...label') }}
  actions={() => [
    {
      variant: 'outline',
      icon: 'lucide:pencil',
      tooltip: t('common.actions.edit'),
      onClick: ({ item }) => openUpdate(item),
    },
    {
      variant: 'outline',
      color: 'red',
      icon: 'lucide:trash-2',
      tooltip: t('common.actions.delete'),
      onClick: ({ item }) => openDelete(item),
    },
  ]}
/>
```
