<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Manual das rules (`.agents/rules/`)

As rules descrevem convenções e APIs próprias do projeto (os wrappers divergem do Mantine/React puro). **Não leia todas**: ache abaixo o que a tarefa toca e leia só as rules indicadas, antes de escrever ou revisar o código.

## Sempre

- `comments.md` — antes de escrever qualquer comentário (regra: quase nunca).
- Não existe `src/`: `@/src/*` e `@/*` apontam para a raiz.

## Quando ler cada rule

| Se a tarefa... | Leia |
|---|---|
| cria ou edita qualquer `.tsx`, ou adiciona texto de interface | `tsx-patterns.md` |
| cria arquivo/pasta novo ou não sabe onde algo deve ficar | `file-organization.md` |
| usa inputs, selects, datas, switch, botões ou `<Form>`, ou monta layout de campos | `components-form.md` |
| usa renderização condicional, itera array no JSX, painel branco (card) ou aba montada uma vez | `components-utils.md` |
| exibe uma tabela ou ações por linha | `components-utils-table.md` |
| cria uma ação do usuário (criar, editar, excluir, aprovar...) ou um formulário com validação | `resources-logic.md` |
| chama um endpoint do client, cria ou altera model, interface (principalmente com campo array) ou enum | `resources-services.md` |
| cria uma rota/página do front | `page-view-hydration.md` |
| mexe na lista paginada com filtros | `paginated-list.md` |
| cria ou edita Route Handler (`app/api/**`) ou schema Drizzle | `api-routes.md` + `resources-repositories.md` |
| lê ou grava no banco, cria arquivo de servidor, script ou migração | `resources-repositories.md` |
| envolve login, logout, cadastro, cookies, renovação de sessão ou "quem está logado" | `session.md` |
| cria ou altera uma ferramenta MCP, o agente, os blocos do chat ou o formulário dinâmico | seção **Chat e MCP** abaixo |

Combinações comuns:

- **Nova ferramenta do estoque**: seção **Chat e MCP**, `api-routes.md`, `tsx-patterns.md` (textos em `tools.*`, `fields.*`, `enums.*` nos 3 locales).
- **Novo endpoint**: `api-routes.md`, `resources-repositories.md` (+ `resources-services.md` para o service do client).
- **Nova tela**: `page-view-hydration.md`, `resources-services.md`, `resources-logic.md`, `components-form.md`, `tsx-patterns.md`.

## Chat e MCP

O chat não tem regra de negócio própria: tudo passa por ferramentas MCP que chamam a API de estoque (`STOCK_API_URL`) com o token do usuário.

- `libs/mcp/tools/*`: uma ferramenta por operação da API (`defineTool`). `interaction`: `auto` (leitura, executa e vira bloco `view`), `confirm` (cartão Confirmar/Editar/Cancelar) ou `form` (formulário dinâmico). Escrita **nunca** é `auto`.
- Campos de formulário em `form.fields` (`shared/chat/forms.ts`); o front gera o yup a partir deles. Senhas em `sensitive` (fora do schema do modelo e do banco).
- `libs/mcp/catalog.ts` registra tudo; `tests/unit/libs/catalog.test.ts` falha se alguma rota da API ficar sem ferramenta, e `tests/coverage-api` executa todas contra a API real.
- `libs/agent/*`: loop do modelo local (cliente OpenAI-compatível próprio, `/v1/chat/completions` em streaming), roteamento de grupos por palavra-chave, fila de inferência (1 por vez), blocos e interações. O modelo propõe; quem grava é o usuário pelo bloco (`/api/chat/blocks/[id]/interaction`).
- Pedido de cadastro que o modelo respondeu só em texto abre o formulário mesmo assim (`detectCreateIntent` em `libs/agent/router.ts`).
- Compra declarada ("comprei…", `detectPurchase`) só oferece `stock_entry` e manda ao modelo só a mensagem atual, sem histórico: ele extrai os itens pelo nome e o servidor resolve os produtos (`resolve` da ferramenta).
- Ids vindos do modelo são conferidos na API antes de virar formulário/confirmação (`libs/agent/optionSources.ts`).
- Visualizações em `app/(protected)/chat/_components/views` (`listConfigs.tsx` para tabelas). Toda `ViewKind` nova precisa de renderizador.

## Testes

| Comando | O quê |
|---|---|
| `make test` | Unitários (jsdom/node): catálogo × rotas da API, esquemas, agente, locales, componentes. |
| `make test-integration` | Rotas do Next com Postgres real (`<POSTGRES_DB>_test`), API de estoque e LLM simulados. |
| `make test-coverage-api` | Todas as ferramentas contra a API real (`COVERAGE_API_EMAIL`/`PASSWORD` de um admin). Cria dados com sufixo único. A API limita 5 logins/min. |
| `make test-eval` | Escolha de ferramenta do modelo local para pedidos típicos (lento em CPU). |
| `make test-e2e` | Playwright contra o app no ar (`APP_PORT`): telas, formulário, confirmação, tema; capturas em `test-results/screens`. |
