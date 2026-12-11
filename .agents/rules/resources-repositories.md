# Repositories e código de servidor

## Banco só via repository

`resources/{módulo}/repositories/{verbo}{Assunto}.ts` é o **único** lugar que importa `db/client.ts`, `db/schema` e `drizzle-orm`. Rotas, pages, layouts, `proxy.ts`, `libs/` e scripts de `db/` só chamam repositories. Exceções: `db/client.ts`, `db/positions.ts` (helper de reorder) e os testes de integração.

- Um arquivo por funcionalidade; função `{verbo}{Assunto}Repository` (`getUsersRepository`, `approveUserRepository`). Verbos: `get`, `create`, `update`, `delete`, `reorder` ou o da ação (`approve`, `rotate`, `revoke`, `sync`).
- Fica no módulo dono do dado (usuários em `user/`, tokens em `auth/`, registros em `list-record/`). Pode chamar repository de outro módulo.
- **Sem HTTP**: nada de `Response`, status ou `msg(...)`. Recebe dados já validados pela rota.
- Regra que depende do estado do banco (chave em uso, último admin, item referenciado) volta como **resultado discriminado**:

  ```ts
  type DeleteUserResult = { ok: true } | { ok: false; reason: 'not_found' | 'self' | 'last_admin' };
  ```

- "Um item": o item ou `null` (nunca `undefined` nem array).
- Dado que sai para a API nunca leva `password_hash`: use `userPublicColumns` / `UserPublicRow` (`user/repositories/getUserById.ts`). Tipos de linha são exportados pelo repository que lê primeiro e reutilizados.

## Escritas

- **Mais de uma tabela/linha** (reorder, partes de objeto, excluir usuário): uma `db.transaction` dentro do repository. Para abortar com motivo: `throw new TransactionAbort(reason)` e, fora, `abortReason(error)` (`db/client.ts`).
- Participar de uma transação aberta por outro repository: último parâmetro `executor: DbExecutor = db`, usado no lugar de `db`.
- **Concorrência** (rotação de token, aprovar, reordenar): `UPDATE ... WHERE <estado esperado> RETURNING`, nunca SELECT-then-UPDATE. Corrida em insert com UNIQUE: `isUniqueViolation(error)`.

```ts
export async function approveUserRepository(userId: number): Promise<UserPublicRow | null> {
  const [user] = await db
    .update(users)
    .set({ status: EUserStatus.APPROVED, updated_at: new Date() })
    .where(and(eq(users.id, userId), eq(users.status, EUserStatus.PENDING)))
    .returning(userPublicColumns);

  return user ?? null;
}
```

## `server-only`

`import 'server-only';` na primeira linha de tudo que é servidor: repositories, `db/**`, `libs/` de servidor, Route Handlers, pages/layouts server, `app/layout.tsx`, `app/manifest.ts`, `proxy.ts` e **qualquer arquivo que importe um deles**. `tests/unit/libs/server-only.test.ts` falha sem a guarda.

- Arquivo `'use client'` nunca tem nem importa `server-only`. Código usado pelos dois lados fica num módulo sem nenhuma das marcas (ex.: `app/admin/users/_components/usersTab.ts`).
- Scripts e migrações só pelos scripts do `package.json` (`npm run db:generate`, `db:migrate`, `db:seed`), que rodam com a condição `react-server`. Nunca `npx drizzle-kit` direto.
- Não são repositories (ficam em `libs/`): sessão, cookies, tokens, senha, rate limiter, envelope da API e parsers puros.
