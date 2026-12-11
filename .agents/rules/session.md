# Sessão e autenticação

Quem emite e valida os tokens é a **API de estoque** (`STOCK_API_URL`). O chat só os guarda em cookies `httpOnly` + `SameSite=Lax`, lidos e gravados **apenas pelo servidor**. O client nunca lê cookie, não guarda token e não envia `Authorization`. Não existe store de sessão no client nem tabela de sessão no banco do chat.

## Quem faz o quê

| Parte | Papel |
|---|---|
| `app/api/auth/{login,register,logout}` | Login chama `loginStockApiRepository` e grava os cookies (`setAuthCookies`); logout revoga na API (`logoutStockApiRepository`) e apaga. Respondem só o `user`. |
| `POST /api/auth/token/refresh` | Sem corpo. `200` par novo; `409` outra requisição acabou de rotacionar (cookies **não** são limpos, o client repete); `503` API fora; `401` sessão morta (cookies apagados). |
| `utils/appClient.ts` | No 401 (fora de login/cadastro/logout/refresh) chama o refresh **uma vez por aba** e repete; se falhar, vai para `/auth/login`. Envia `x-locale` em toda chamada. |
| `proxy.ts` | Renova na **navegação**: sem cookie de access e com refresh → rotaciona antes da página renderizar. Não toca em `/api/`. |
| `libs/auth/session.ts` | Pages/layouts: `verifySession()` (redireciona). Rotas: `requireApiUser` (devolve `{ user, accessToken }`; o token vai para o `ToolContext` das ferramentas MCP). |
| Layouts server (`(protected)`, `auth`) | Decidem acesso e passam o usuário por props (`<AppShell user={user}>`). Administração é decidida pela API (`is_admin`) e pelo catálogo de ferramentas (`admin: true`). |
| `app/api/mcp` | Clientes MCP externos: `Authorization: Bearer <access token da API>`. |

## Regras

- Usuário num componente client: sempre por props vindas do layout/page server. Nunca decida acesso com `useEffect`.
- Toda chamada do client pelo `appClient` (é ele que renova).
- Rotação sempre via `refreshSessionOnce`: requisições simultâneas com o mesmo refresh compartilham a mesma rotação, senão a API revoga a família inteira como reuso.
- Troca de senha pelo chat (`password_change`) devolve uma sessão nova: a rota de interação grava os cookies novos.
- Senhas nunca chegam ao modelo: campos em `sensitive` são removidos do schema enviado ao LLM e do que é salvo no banco.
- Login: `onSuccess` só navega (`router.push('/chat')` + `router.refresh()`). Logout: `onSettled` navega para o login.
