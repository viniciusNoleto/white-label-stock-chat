# Services, models e enums (lado client de um módulo)

## Services (`services/{verbo}{Recurso}.ts`)

Uma função por endpoint, só a chamada HTTP via `appClient` (`utils/appClient.ts`, que renova a sessão no 401 — nunca use `fetch` direto para `/api`). Sem lógica de negócio.

| Elemento | Padrão |
|---|---|
| Função | `{verbo}{Recurso}Service` (`getListFieldsService`, `updateListFieldService`) |
| Query key | `GET` de lista: `GET_{RECURSO}S_KEY = ['get-...']`; com parâmetro: função (`GET_USERS_KEY(status)`). Só serviços `GET` exportam key. |
| Tipos | `Get{Recurso}ServiceQuery` (query string), `{Verbo}{Recurso}ServicePayload` (corpo) |
| Genérico do `appClient` | a interface do model (`IListField`), nunca `any` |
| `signal` | só em `GET` (`QueryFnCtx`) |

Tipos de suporte: `PayloadBody<T>`, `PayloadQuery<T>`, `PaginatedResponse<T>` (`shared/types/api.ts`), `QueryFnCtx` (`shared/types/tanstack.ts`).

```ts
export const GET_USERS_KEY = (status?: `${EUserStatus}`) => ['get-users', status ?? 'all'];

export function getUsersService({ signal, query }: QueryFnCtx & PayloadQuery<GetUsersServiceQuery>) {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);

  const qs = params.toString();

  return appClient.get<IUser[]>(`/api/admin/users${qs ? `?${qs}` : ''}`, { signal });
}

export function updateListFieldService({ fieldId, body }: { fieldId: number } & PayloadBody<UpdateListFieldServicePayload>) {
  return appClient.put<IListField>(`/api/settings/fields/${fieldId}`, { body });
}
```

`PATCH` sem campos passa `body: {}`; `DELETE` usa `appClient.delete<null>(url)`.

## Models (`models/{Recurso}.ts`)

Interface `I{Recurso}` espelhando exatamente o JSON da API (snake_case, datas como `string`). Não reexporte enums como tipos no model: importe o enum de `enums/`.

### Campo array → classe instanciadora (obrigatório)

Array vindo da API é a maior fonte de erro no front (`undefined.map`). Quando a interface tem **qualquer campo array**:

1. Na interface o array é **opcional** (`items?: IInternalListItem[]`) — o tipo obriga quem lê o dado cru a tratar `undefined`.
2. Crie a classe `{Recurso}` (sem `I`; se colidir com global do JS, `{Recurso}Model`, ex.: `ObjectModel`) cujo construtor recebe a interface e garante todo array (`?? []`). Arrays de outros models com array são instanciados pela classe deles.
3. O service aplica `.then(instantiate({ClasseRaiz}))` (`utils/instantiate.ts`). A classe raiz é a do `data` da resposta: se `data` é uma lista, cada item é instanciado; se é objeto, ele próprio. Resposta paginada: `instantiate(Paginated<IItem>)` (`shared/models/Paginated.ts`).
4. Telas, logics e componentes tipam com a **classe** (`InternalList`, `ObjectModel`), nunca com a interface.
5. A classe só tem dados e normalização no construtor — **sem métodos nem getters**: na hidratação ela chega ao client como objeto simples (ver `page-view-hydration.md`).

```ts
export interface IInternalList {
  id: number;
  name: string;
  items?: IInternalListItem[];
}

export class InternalList {
  id: number;
  name: string;
  items: IInternalListItem[];

  constructor(data: IInternalList) {
    this.id = data.id;
    this.name = data.name;
    this.items = data.items ?? [];
  }
}

export class ListConfig {
  internal_lists: InternalList[];

  constructor(data: IListConfig) {
    this.internal_lists = (data.internal_lists ?? []).map(list => new InternalList(list));
  }
}
```

```ts
export function getInternalListsService({ signal }: QueryFnCtx) {
  return appClient.get<IInternalList[]>('/api/settings/lists', { signal }).then(instantiate(InternalList));
}

export function getListRecordsService({ signal, query }: QueryFnCtx & PayloadQuery<GetListRecordsServiceQuery>) {
  return appClient.get<PaginatedResponse<IListRecord>>(`/api/list-records?...`, { signal }).then(instantiate(Paginated<IListRecord>));
}
```

Vale para todo service cujo `data` tenha array (GET e também create/update que devolvem o recurso).

## Enums (`enums/{Nome}.ts`)

Todo slug fixo vindo/enviado à API (`status`, `type`, `role`...) é um string enum `E{Nome}`, um por arquivo, chave `UPPER_SNAKE` e valor = slug exato. Em tipos de payload/interface use `` `${EListFieldType}` ``.
