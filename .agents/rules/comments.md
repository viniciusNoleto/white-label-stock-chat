# Comentários

O código deve se explicar por nomes, tipos e estrutura. Comentário é exceção.

## Quando comentar

Só quando o leitor **não conseguiria entender o porquê** lendo o código:

- Fluxo muito complexo (ex.: concorrência na rotação de refresh token, janela de reuso).
- Decisão incomum ou contraintuitiva que alguém "corrigiria" por engano (ex.: atrás do proxy o IP do cliente vem do `X-Real-IP`, não do primeiro item do `X-Forwarded-For`).
- Regra importante/única que não aparece em nenhum outro lugar (segurança, restrição externa, bug de biblioteca).

O comentário explica o **porquê**, em uma ou duas linhas. Nunca o **o quê**.

## Proibido

- Descrever o que o código faz (`// busca o usuário`, `// retorna null se não achar`).
- Repetir o nome da função/variável/tipo em JSDoc.
- Histórico de mudanças (`// antes era X`, `// corrigido na revisão`) — isso é do git.
- Referências a regras/documentação (`// ver .agents/rules/...`) — as regras já são lidas antes de escrever código.
- Separadores e títulos de seção (`// ---- helpers ----`, `{/* Header */}`).
- Código comentado.

## Exemplos

```ts
// ❌
// Busca o usuário pelo id e retorna null se não existir.
export async function getUserByIdRepository(userId: number) { ... }

// ❌
// Antes o rate limit vinha depois da autenticação; agora vem antes.
const retryAfter = await isRateLimited(request, { scope: 'GET /api/users' });

// ✅ — decisão contraintuitiva com impacto de segurança
// O primeiro item do X-Forwarded-For é enviado pelo cliente (falsificável); o proxy grava o IP real em X-Real-IP.
const ip = request.headers.get('x-real-ip');
```
