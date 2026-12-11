# Route Handlers (`app/api/**/route.ts`)

## Ordem obrigatória de uma rota

1. `import 'server-only';` (ver `resources-repositories.md`).
2. **Rate limit primeiro** (`libs/rateLimiter.ts`), antes de autenticar. Exceção: `/api/health`.
3. Autenticação: `requireApiUser(request)` / `requireApiAdmin(request)` (`libs/auth/session.ts`), que devolvem `{ user }` ou `{ response }` (401/403).
4. Validação de formato do corpo/params **na rota** (ou em função pura de `libs/`).
5. Repository (nunca `db`/`drizzle-orm` na rota) → traduz o resultado em status + mensagem.
6. `try/catch` com `console.error('[rota:método]', error)` e `jsonError(MESSAGES.serverError, 500)`.

```ts
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const retryAfter = await isRateLimited(request, { scope: 'PUT /api/settings/fields/[id]' });
  if (retryAfter) return rateLimitResponse(retryAfter);

  const { response } = await requireApiAdmin(request);
  if (response) return response;

  try {
    const fieldId = parseRouteId((await params).id);
    if (!fieldId) return jsonError(MESSAGES.notFound, 404);

    // validar body → patch
    if (Object.keys(patch).length === 0) return jsonError(NOTHING_TO_UPDATE, 422);

    const result = await updateListFieldRepository(fieldId, patch);
    if (!result.ok) return jsonError(MESSAGES.notFound, 404);

    return jsonOk(result.field, msg('Campo atualizado.', 'Campo actualizado.', 'Field updated.'));
  } catch (error) {
    console.error('[settings/fields:put]', error);
    return jsonError(MESSAGES.serverError, 500);
  }
}
```

## Rate limit

- `scope` = método + caminho com `[id]` (não o id real).
- Padrão (sem limite explícito): `WRITE_RATE_LIMIT` (60/min por IP). Leituras: `...READ_RATE_LIMIT` (300/min).
- Limite por conta: `identifier` próprio (ex.: login usa IP + e-mail) e `resetRateLimit` no sucesso.

## Resposta

- Sempre pelo envelope de `libs/api.ts`: `jsonOk(data, msg(pt, es, en))` / `jsonError(message, status)` → `{ success, message, data }`.
- `message` é sempre i18n (`msg(...)` ou `MESSAGES.*`), nunca string.
- **Todas as chaves JSON em snake_case.** Como o Drizzle serializa pelo nome da propriedade JS, no schema (`db/schema/`) propriedade = nome da coluna (`color_hex: varchar('color_hex')`, nunca `colorHex`).

## Validação

- Ids de rota: `parseRouteId` (inválido → 404). Ids opcionais do corpo: `parseOptionalId`.
- PUT sem nenhum campo útil → 422 (`NOTHING_TO_UPDATE`), nunca `.set({})`.
- Tipos de campo: `LIST_FIELD_TYPES` / `OBJECT_SUB_FIELD_TYPES` (`libs/settings.ts`), nunca lista local.
- Reorder em lote: `parsePositionChanges` (`{ changes: [{ id, position }] }`).

## Testes

Toda mudança em `app/api/`, `libs/`, `proxy.ts` ou repositories vem com teste em `tests/integration/` (Postgres real: `npm run test:integration`, banco com `test` no nome).
