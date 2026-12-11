# Rotas do front — `page.tsx` (server) + `view.tsx` (client)

Toda rota tem os dois arquivos na mesma pasta:

- `page.tsx`: server component, `import 'server-only'`, `export default async function {Nome}Page`. Trata sessão, `params`/`searchParams` e busca dados.
- `view.tsx`: `'use client'`, `export function {Nome}View` (named). Recebe tudo por props.

Rota sem dado (login, cadastro, home): a page só renderiza a view, sem `QueryClient`.

## Hidratação (rota que depende de dados da API)

- A page busca **direto no repository** (nunca `fetch` para a própria API nem service) com `getQueryClient().fetchQuery`, usando a **mesma `queryKey`** do service.
- O `queryFn` devolve o envelope da API: `async () => toQueryResponse(await getXRepository())`. O repository é o mesmo da rota `GET`.
- Se o service aplica `instantiate` (model com array, `resources-services.md`), a page passa a mesma classe raiz para o `toQueryResponse`: `async () => toQueryResponse(await getInternalListsRepository() as IInternalList[], InternalList)`. Ele instancia tudo e serializa uma única vez no fim (instâncias de classe não podem ir do Server para o Client Component).
- Entrega `<Hydrate state={dehydrate(queryClient)}>` em volta da view.
- Todo `useQuery` que lê uma chave hidratada (na view ou em `_components/`) tem **`refetchOnMount: false`**. Atualizações depois vêm de `refetch()`/`invalidateQueries` nas mutações. Sem estado de "carregando" para o dado inicial.
- Acesso decidido no servidor (`verifySession`/`requireAdmin` em layout ou page, `notFound()`/`redirect()`).
- Listas paginadas com filtros **não** são hidratadas (`paginated-list.md`).

```tsx
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const currentUser = await requireAdmin();
  const { tab } = await searchParams;
  const queryClient = getQueryClient();

  await Promise.all([EUserStatus.APPROVED, EUserStatus.PENDING].map(status => queryClient.fetchQuery({
    queryKey: GET_USERS_KEY(status),
    queryFn: async () => toQueryResponse(await getUsersRepository({ status })),
  })));

  return (
    <Hydrate state={dehydrate(queryClient)}>
      <AdminUsersView
        currentUserId={currentUser.id}
        initialTab={parseUsersTab(tab)}
      />
    </Hydrate>
  );
}
```

```tsx
const { data: usersData, refetch: usersRefetch } = useQuery({
  queryKey: GET_USERS_KEY(EUserStatus.APPROVED),
  queryFn: ({ signal }) => getUsersService({ signal, query: { status: EUserStatus.APPROVED } }),
  refetchOnMount: false,
});
```

Função usada pela page e pela view (ex.: normalizar a aba da URL) fica num módulo comum em `_components/`, sem `'use client'` nem `server-only`. Aba sincronizada com a URL: `useQueryParamState` (`utils/hooks.ts`).
