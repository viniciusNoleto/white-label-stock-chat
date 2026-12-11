# Lista paginada com filtros (ex.: registros em `app/(protected)/list/view.tsx`)

- Não é hidratada: página, itens por página e filtros vivem no client, com **refetch manual**.
- `page` e `perPage` usam `useImmediateState` (`utils/state.ts`): o valor muda na hora, antes do `refetch()` ler o closure.
- A `queryKey` **nunca** inclui página nem filtros.
- Toda troca de página/itens por página chama `refetch()` em seguida; trocar itens por página ou filtros volta para a página 1.
- Filtros disparam com `useDebouncedEffect(fn, [filtros], 500)` (objeto inteiro como dependência).
- Página, itens por página e filtros são espelhados na URL (`router.replace(..., { scroll: false })`) e lidos dela ao montar.

```tsx
const [page, setPage] = useImmediateState(initialPage);
const [perPage, setPerPage] = useImmediateState(initialPerPage);

const { data: recordsData, isFetching: recordsIsFetching, refetch: recordsRefetch } = useQuery({
  queryKey: GET_LIST_RECORDS_KEY,
  queryFn: ({ signal }) => getListRecordsService({ signal, query: { filters: activeFilters, page, per_page: perPage } }),
});

useDebouncedEffect(() => {
  setPage(1);
  recordsRefetch();
}, [filterRows], 500);

const records = useMemo(() => recordsData?.data.items ?? [], [recordsData]);
const recordsMeta = useMemo<Partial<PaginatedMeta>>(() => recordsData?.data.meta ?? {}, [recordsData]);

<UtilsTable
  rows={records}
  rowKey={({ item }) => item.id}
  loading={recordsIsFetching}
  lastPage={recordsMeta.last_page ?? 1}
  page={page}
  perPage={perPage}
  perPageOptions={PER_PAGE_OPTIONS}
  setPerPage={(newPerPage) => {
    setPerPage(newPerPage);
    setPage(1);
    recordsRefetch();
  }}
  setPage={(newPage) => {
    setPage(newPage);
    recordsRefetch();
  }}
  columns={tableColumns}
/>
```
