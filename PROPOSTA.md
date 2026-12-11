# White Label Stock Chat: proposta

> Status: **proposta, nada implementado.** Este documento descreve como operar o White Label Stock inteiro por uma conversa com IA. A conversa fala com a API ([`white-label-stock-api`](../white-label-stock-api)) via **MCP** e monta na tela listas, painéis e formulários quando é preciso mostrar ou pedir dados.
>
> **Versão 2: fase de teste.** Tudo roda numa **única aplicação Next.js** (sem Go por enquanto), e a IA é um **modelo rodando localmente** (via Ollama ou outro servidor compatível com a API da OpenAI), sem depender de provedor externo. As fronteiras foram desenhadas para que o servidor MCP e o orquestrador possam ir para Go mais tarde, e para que o modelo local possa ser trocado por outro sem mexer no resto (veja [16](#16-caminho-de-evolução-go-e-outros-modelos)).

---

## Sumário

1. [Objetivo e princípios](#1-objetivo-e-princípios)
2. [O que a análise dos projetos mostrou](#2-o-que-a-análise-dos-projetos-mostrou)
3. [Arquitetura](#3-arquitetura)
4. [IA local](#4-ia-local)
5. [Servidor MCP (módulo `server/mcp`)](#5-servidor-mcp-módulo-servermcp)
6. [Orquestrador do agente (módulo `server/agent`)](#6-orquestrador-do-agente-módulo-serveragent)
7. [Interface generativa: o "modo interação"](#7-interface-generativa-o-modo-interação)
8. [Autenticação, sessão e dados sensíveis](#8-autenticação-sessão-e-dados-sensíveis)
9. [Cobertura completa: cada função do sistema no chat](#9-cobertura-completa-cada-função-do-sistema-no-chat)
10. [Fluxos de exemplo](#10-fluxos-de-exemplo)
11. [Estrutura do projeto e stack](#11-estrutura-do-projeto-e-stack)
12. [Qualidade: testes e escolha do modelo](#12-qualidade-testes-e-escolha-do-modelo)
13. [Ambiente local e deploy](#13-ambiente-local-e-deploy)
14. [Plano de entrega em fases](#14-plano-de-entrega-em-fases)
15. [Riscos, decisões em aberto e mudanças sugeridas na API](#15-riscos-decisões-em-aberto-e-mudanças-sugeridas-na-api)
16. [Caminho de evolução: Go e outros modelos](#16-caminho-de-evolução-go-e-outros-modelos)

---

## 1. Objetivo e princípios

**Objetivo:** tudo que hoje se faz pelas telas do `white-label-stock-web` deve poder ser feito só pelo chat, cobrindo o fluxo de estoque inteiro: cadastros base, produtos com receita, entrada e produção, ajustes, transferências, baixas, pacotes de entrega, auditoria, painel, usuários e cadastros pendentes. Quando a tarefa pede dados estruturados, o chat **monta o componente visual**: uma tabela, um card ou um formulário pré-preenchido.

| Princípio | Consequência |
|---|---|
| **A API continua sendo a única fonte de verdade.** | O chat não acessa o banco da API e não duplica regras de negócio. Validação, FEFO, travas e auditoria continuam no Laravel. O chat só **traduz intenção em chamadas**. |
| **O modelo propõe; o código garante.** | Confirmação de escrita, permissões de admin e campos sensíveis são aplicados no servidor Next, nunca por instrução no prompt. Com um modelo local, que erra mais que um modelo grande hospedado, isso pesa ainda mais. |
| **A tela é determinística; o texto é do modelo.** | Tabelas e formulários vêm de componentes e schemas versionados no código. O modelo escolhe *qual* componente mostrar e com quais dados, mas não inventa HTML nem formulários livres. |
| **Local e independente de provedor.** | Os dados do estoque não saem da infraestrutura do cliente. O modelo é configurado por variável de ambiente (URL + nome), então trocar de modelo ou de servidor de inferência não muda código. |
| **MCP como fronteira.** | As ferramentas ficam num módulo MCP isolado, exposto também em `/api/mcp` para outros clientes MCP. É essa fronteira que permite levar o MCP para Go depois. |
| **White label igual ao web.** | Uma instância por marca, `APP_NAME`, cores por variáveis CSS e os mesmos três idiomas (`pt-br`, `es-mx`, `en-us`). |

---

## 2. O que a análise dos projetos mostrou

### 2.1 API (`white-label-stock-api`)

- **Laravel 13 + PostgreSQL 16**, REST/JSON, instância única por marca (sem multi-tenancy).
- **Envelope único** em todas as respostas: `{ success, message: { "pt-br", "es-mx", "en-us" }, data }`. Os erros vêm com `data: null` e um status de significado preciso: 401 (sessão), 403 (admin / cadastro pendente), 404, 409 (registro em uso **ou** corrida de concorrência, "tente de novo"), 422 (payload ou regra de negócio), 429 (com `Retry-After`) e 503 (manutenção).
- **A mensagem já vem traduzida nos três idiomas.** O MCP repassa a mensagem do idioma do usuário, e o modelo explica o erro sem precisar adivinhar a regra. Isso ajuda bastante um modelo local menor.
- **Quantidades são `decimal(15,4)` transportadas como string** (`"2.5000"`). O chat nunca deve convertê-las para `number` do JavaScript.
- **Autenticação:** tokens opacos. O access token dura 15 min e o refresh token dura 30 dias, com rotação e detecção de reuso (reapresentar um refresh já rotacionado derruba a família inteira). Refreshes concorrentes com o mesmo token, dentro de 10 s, recebem o mesmo par.
- **Dois papéis:** admin (usuários e cadastros) e usuário comum (todo o estoque).
- **Paginação** `{ items, meta: { page, per_page, total, last_page } }`, com `per_page` máximo de 100 e padrão de 8.

**Domínio** (o que o chat precisa "entender"):

| Conceito | Detalhe relevante para a conversa |
|---|---|
| Unidade, categoria (`color_hex`), armazenamento | Cadastros simples. Excluir uma unidade em uso → 409. |
| Produto | `is_atomic` (cada unidade é um item com código próprio) ou granel (um item é um lote com quantidade). Também tem `shelf_life_days`, categorias e **receita** (`components: [{ id, quantity_required }]`, sem ciclos). Trocar entre atômico e granel só é possível sem itens. |
| Item | Código gerado (`{SKU}-0001`), `produced_at` (nunca no futuro), `expires_at` calculado. A entrada pode **consumir a receita** (FEFO, nunca vencidos). Um lote a granel aceita `quantity`, `quantity_add` ou `quantity_subtract` (um modo por vez). |
| Baixa (`DELETE /items/{id}`) | `reason`: `expired` / `damaged` / `lost` / `other`. **O web ainda não envia o motivo; o chat sempre enviará.** |
| Pacote de entrega | Reserva FEFO ou `item_ids` escolhidos (só atômico). Estados: `pending` → `delivered` (passa a ser imutável). A entrega falha se algum item **venceu depois de reservado**. |
| Movimentações | Log de auditoria com 7 tipos, filtros por tipo, motivo e período, e um `summary` agregado por produto. |
| Painel | Estoque, entregas, perdas, atividade diária, mais entregues, cobertura de reposição e alertas de validade, para 7, 30 ou 90 dias. |

### 2.2 Web (`white-label-stock-web`)

- Angular 22 SSR. O Express faz proxy de `/api/**`, então o navegador nunca fala direto com a API. Os tokens ficam em cookies **não httpOnly** e o SSR renova a sessão antes de renderizar.
- Telas: painel, operação (`/inventory/stock`), itens, produtos, movimentações, entregas, unidades, categorias, armazenamentos, usuários e cadastros (admin).
- **Úteis para reaproveitar como referência:**
  - os schemas Yup dos formulários (regras de UI);
  - os textos de `src/locales/*.ts`;
  - a paleta em `styles.css`;
  - o padrão de branding (`APP_NAME` em tempo de execução);
  - a lógica de renovação de sessão de `src/server/page-session.ts`.

### 2.3 Lacunas da API que afetam o chat

Situação depois das rotas novas da API (alterações ainda não commitadas em 2026-12-11):

| Lacuna original | Situação | Como o chat usa |
|---|---|---|
| `reason` opcional na baixa | ⏳ continua opcional | a tool exige `reason` (enum obrigatório no schema) |

---

## 3. Arquitetura

```
┌───────────────────────── navegador ─────────────────────────┐
│  React (Next.js)                                            │
│  • conversa (stream)  • renderizador de UI blocks           │
│  • formulários (react-hook-form + zod)  • tabelas, gráficos │
└──────────────┬──────────────────────────────────────────────┘
               │ mesma origem, cookie httpOnly
┌──────────────▼──────────────────────────────────────────────┐
│  Servidor Next.js (Node runtime)                            │
│                                                             │
│  app/api/chat ──► server/agent  (loop, política, resumo)    │
│                     │      │                                │
│                     │      └── cliente MCP (em memória) ─┐  │
│                     │                                    │  │
│  app/api/mcp  ──────┼──── server/mcp (tools/resources) ◄─┘  │
│  (clientes externos)│           │                           │
│  app/api/ui/*  ─────┘           │ REST + Bearer do usuário  │
│  server/session (tokens API)    │                           │
│  server/db (SQLite → Postgres)  │                           │
└─────────────┬───────────────────┼───────────────────────────┘
              │ HTTP compatível    │
              │ com a API OpenAI   │
      ┌───────▼────────┐   ┌───────▼────────────────────────┐
      │ Ollama         │   │ white-label-stock-api (Laravel) │
      │ (modelo local) │   └────────────────────────────────┘
      └────────────────┘
```

**Pontos-chave:**

- **Um único processo Next.js** com quatro módulos no servidor (`agent`, `mcp`, `session`, `db`). O navegador fala só com a própria origem, como no web atual: sem CORS, e os tokens da API nunca chegam ao JavaScript do cliente.
- **O MCP é um módulo de verdade, não só um rótulo.** Ele é construído com o SDK oficial TypeScript (`@modelcontextprotocol/sdk`). O agente se conecta a ele pelo **transporte em memória** (sem rede, sem custo), e o mesmo servidor é exposto em **`/api/mcp`** (Streamable HTTP) para testar com outros clientes MCP. O agente **só enxerga as tools pelo MCP**, nunca chama a API direto. Assim a fronteira se mantém e o módulo pode ser extraído (inclusive reescrito em Go) sem tocar no agente.
- **Ollama** roda ao lado, como contêiner ou no host, e o Next fala com ele por HTTP no formato da API da OpenAI (`/v1/chat/completions`). Qualquer servidor que fale esse formato (llama.cpp `llama-server`, LM Studio, vLLM) é intercambiável.

### 3.1 Biblioteca do agente: Vercel AI SDK

| Opção | Avaliação |
|---|---|
| **AI SDK (`ai` + `@ai-sdk/react`)** ✅ | Independente de provedor (provedor compatível com OpenAI → Ollama; trocar depois é uma linha). Traz streaming, loop de tools com limite de passos e o hook `useChat`, que já entrega as **chamadas de tool como partes tipadas da mensagem**, que é exatamente o que a UI generativa precisa renderizar. Também suporta tools **sem execução automática** (o padrão human-in-the-loop) e tem cliente MCP. |
| Loop manual com o SDK `openai` apontado para o Ollama | Funciona, mas reimplementa o streaming, o protocolo com o navegador e o estado das tools. Só vale se o AI SDK atrapalhar. |
| LangChain / LangGraph JS | Camada a mais, sem ganho para este caso. |

> As versões e APIs exatas do AI SDK (nomes de opções como o limite de passos, a aprovação de tools e a separação entre a saída para o modelo e para a UI) devem ser conferidas na documentação da versão instalada no momento da implementação. Este documento descreve o **comportamento** desejado.

---

## 4. IA local

### 4.1 Servidor de inferência

- **Ollama** é a recomendação para o teste: instalação simples, gerencia os modelos (`ollama pull`), expõe a API compatível com OpenAI e tem suporte a tool calling nos modelos que o suportam.
- Configuração relevante:
  - **`num_ctx`** (janela de contexto): o padrão do Ollama é pequeno; subir para **16k–32k**, porque o prompt com as tools passa fácil de alguns milhares de tokens;
  - **`temperature` baixa** (0–0,3): mais consistência na escolha de tools;
  - **`keep_alive`** longo: evita recarregar o modelo a cada conversa.
- Variáveis de ambiente: `LLM_BASE_URL` (ex.: `http://ollama:11434/v1`), `LLM_MODEL`, `LLM_CONTEXT`, `LLM_TEMPERATURE`, `LLM_API_KEY` (vazio no Ollama).

### 4.2 Escolha do modelo

O requisito principal é **tool calling confiável e bom português**, mais do que conhecimento geral. Candidatos a avaliar (famílias com tool calling no Ollama na data desta proposta; a lista muda rápido, então a decisão sai da avaliação da [seção 12](#12-qualidade-testes-e-escolha-do-modelo)):

| Porte | Exemplos de família | Memória aproximada (quantização Q4) | Uso |
|---|---|---|---|
| ~7–8B | Qwen3 8B, Llama 3.1 8B | ~5–6 GB de VRAM | desenvolvimento, máquina modesta |
| ~14–24B | Qwen3 14B, Mistral Small, GPT-OSS 20B | ~10–16 GB | **alvo provável para produção local** |
| ~30B+ | Qwen3 32B / variantes MoE | ~20 GB+ | se a avaliação mostrar ganho que compense |

- Sem GPU dá para rodar na CPU, mas a latência por resposta fica em dezenas de segundos. Serve para desenvolver, não para o balcão.
- Modelos com "modo de raciocínio" (ex.: Qwen3) podem ter esse modo **desligado** nos turnos simples, para ganhar velocidade.

### 4.3 Limitações de modelos locais e como o desenho compensa

| Limitação | Mitigação no desenho |
|---|---|
| **Muitas tools confundem modelos menores** (o catálogo completo tem ~45) | **Roteamento de tools** ([6.3](#63-roteamento-de-tools)): a cada turno, só o grupo relevante (5–12 tools) é enviado ao modelo. |
| Argumentos inválidos ou JSON malformado | Validação com **zod** antes de executar. Em caso de erro, o erro de validação volta ao modelo como resultado da tool, para que ele corrija (até 2 tentativas). Se ainda faltar dado, a política sobe para **formulário**, e o usuário completa. |
| Contexto curto | **Resumo para o modelo × dados completos para a tela** ([6.4](#64-o-que-o-modelo-vê--o-que-a-tela-vê)), histórico podado/resumido e descrições de tools curtas. |
| Escolhe o id errado ou "inventa" ids | Ids sempre via `lookup`, `ui_ask_choice` na ambiguidade e **confirmação humana em toda escrita**. |
| Mais lento que um modelo hospedado | **Caminhos sem modelo**: paleta de comandos, ações de linha, paginação e filtros nos blocos, e formulários abertos direto. O modelo fica para o que é linguagem natural. |
| Chamadas paralelas de tool pouco confiáveis | O loop aceita uma ou várias por passo, e nada depende de paralelismo. |
| Varia muito entre modelos | Prompt e descrições testados por **avaliação automática** por modelo ([12](#12-qualidade-testes-e-escolha-do-modelo)), com o modelo escolhido por número e não por impressão. |

---

## 5. Servidor MCP (módulo `server/mcp`)

### 5.1 Base técnica

- SDK oficial **`@modelcontextprotocol/sdk`** (TypeScript), schemas em **zod**.
- Transportes:
  - **em memória** para o agente do próprio Next;
  - **Streamable HTTP** em `app/api/mcp/route.ts` para clientes externos (MCP Inspector, Claude Desktop/Code, outros agentes locais).
- Cliente REST tipado da API Laravel em `server/mcp/api/` (tipos escritos à mão para cada Resource; são poucos e estáveis).
- **Sem estado:** cada chamada recebe o contexto do usuário (o access token) do chamador. No transporte em memória, ele chega pelo contexto da requisição; em `/api/mcp`, pelo header `Authorization`.

### 5.2 Catálogo de tools

Convenções:

- O nome segue `dominio_acao`, e as descrições são curtas, em português.
- Cada tool declara **annotations** MCP (`readOnlyHint`, `destructiveHint`, `idempotentHint`), um grupo (`group`, usado no roteamento) e a política de interação (`interaction`: `auto` | `confirm` | `form`) em `_meta`.
- Cada tool declara `inputSchema` **estrito** (enums fechados, sem campos extras) e `outputSchema`, e devolve `structuredContent`, que é o que a interface renderiza.

**Leitura (`interaction: auto`)**

| Tool | Grupo | Endpoint | Observação |
|---|---|---|---|
| `dashboard_get` | painel | `GET /dashboard?period=` | `period` ∈ 7 / 30 / 90 |
| `stock_list` | estoque | `GET /stock` | visão de operação |
| `items_list` | estoque | `GET /items` | filtros: código, produto, armazenamento, `expiration`, `expires_at` |
| `item_get` | estoque | `GET /items/{id}` | |
| `products_list` / `product_get` | produtos | `GET /products?search=` / `GET /products/{id}` | estoque, reservado, vencido e receita |
| `units_list` / `categories_list` / `storages_list` (+ `*_get`) | cadastros | `GET /units?search=` … / `GET /units/{id}` … | |
| `lookup` | **sempre** | (composta) | `{ kind: unit\|category\|storage\|product\|item\|package\|user, query }` → candidatos `{ id, label, score }` |
| `movements_list` / `movements_summary` | auditoria | `GET /stock-movements[/summary]` | todos os filtros |
| `packages_list` / `package_get` | entregas | `GET /delivery-packages[/{id}]` | |
| `me_get` | conta | `GET /auth/me` | |
| `users_list` 🔒 / `registration_requests_list` 🔒 | admin | `GET /users`, `GET /registration-requests` | |

**Escrita**

| Tool | Grupo | Endpoint | `interaction` | Observação |
|---|---|---|---|---|
| `unit_create` / `unit_update` / `unit_delete` | cadastros | `/units` (edição: `PATCH`) | form / form / confirm | 409 → em uso |
| `category_create` / `_update` / `_delete` | cadastros | `/item-categories` (edição: `PATCH`) | form / form / confirm | seletor de cor |
| `storage_create` / `_update` / `_delete` | cadastros | `/storages` (edição: `PATCH`) | form / form / confirm | `description: null` limpa |
| `product_create` | produtos | `POST /products` | form | receita como lista editável |
| `product_update` | produtos | `PATCH /products/{id}` | form | só os campos alterados; receita e categorias só se enviadas |
| `product_delete` | produtos | `DELETE /products/{id}` | confirm | |
| `items_create` | estoque | `POST /items` | form | produção / entrada, `consume_components` |
| `item_update` | estoque | `PATCH /items/{id}` | confirm | datas e armazenamento (transferência) |
| `item_adjust_quantity` | estoque | `PATCH /items/{id}` | confirm | `mode: add\|subtract\|set`. `set` traz o aviso de sobrescrita, igual ao web |
| `item_write_off` | estoque | `DELETE /items/{id}` | confirm | `reason` **obrigatório** |
| `package_create` / `package_update` | entregas | `POST` / `PATCH /delivery-packages/{id}` | form | linhas por produto e escolha opcional de itens; no PATCH, sem `items` as reservas ficam |
| `package_delete` / `package_deliver` | entregas | `…/{id}`, `…/{id}/deliver` | confirm | a entrega é irreversível |
| `password_change` | conta | `PUT /auth/password` | form (sensível) | veja [8.3](#83-campos-sensíveis-nunca-passam-pelo-modelo) |
| `registration_approve` 🔒 / `registration_reject` 🔒 | admin | `/registration-requests/{id}` | confirm | |
| `user_delete` 🔒 / `user_reset_password` 🔒 | admin | `/users/{id}` | confirm / form (sensível) | |

🔒 = só aparece para o modelo se `me.is_admin`. `login`, `register`, `logout` e `token/refresh` são fluxos de sessão do servidor, não tools.

### 5.3 Resources e prompts MCP

- **Resources:** `stock://enums/*` (tipos de movimentação, motivos de baixa, filtros de validade e status de pacote, com rótulos nos três idiomas) e `stock://glossary` (atômico × granel, FEFO, reservado, cobertura). O glossário é a mesma fonte do prompt de sistema.
- **Prompts:** `producao_do_dia`, `fechamento_perdas_mes`, `separar_pedido` e `conferencia_validade`. Aparecem como sugestões rápidas no chat.

### 5.4 Tradução de erros (envelope → resultado MCP)

| API | Resultado da tool | O que o modelo faz |
|---|---|---|
| 2xx | `structuredContent` = `data`, e `content` = resumo textual curto | segue o fluxo |
| 422 | `isError: true` + `message[locale]` + `code: "business_rule"` | explica ao usuário e o formulário reabre com o erro no campo |
| 409 em uso | `code: "in_use"` | explica o que impede a operação |
| 409 concorrência | **tenta de novo 1x** com backoff; se persistir: `code: "retry"` | sugere tentar de novo |
| 404 | `code: "not_found"` | usa `lookup` |
| 403 | `code: "forbidden"` | informa que é uma ação só de admin |
| 401 | não chega ao modelo: a sessão é renovada e a chamada repetida | |
| 429 / 503 | `code: "unavailable"` + `retry_after` | avisa e espera |

O `X-Request-Id` da API vai no `_meta` do resultado e aparece na UI ("código do erro: …") para suporte.

### 5.5 Convenções de dados

- **Quantidades:** `z.string().regex(/^\d{1,11}(\.\d{1,4})?$/)`. Contas (ex.: a prévia de consumo da receita) usam **`decimal.js`**, nunca `number`.
- **Datas:** `YYYY-MM-DD`. O "hoje" é o **dia do negócio** (`BUSINESS_TIMEZONE`, igual ao da API), calculado com Luxon e informado ao modelo a cada turno.
- **Paginação:** toda listagem aceita `page` / `per_page` e devolve `meta`. O padrão do MCP é `per_page=20`.

---

## 6. Orquestrador do agente (módulo `server/agent`)

### 6.1 Chamada ao modelo

- AI SDK com provedor **compatível com OpenAI**, apontado para `LLM_BASE_URL` / `LLM_MODEL`.
- `streamText` em `app/api/chat/route.ts` (Node runtime), resposta em stream no protocolo do AI SDK, consumida por `useChat` no cliente.
- As tools vêm do **cliente MCP em memória** (`listTools` → convertidas para tools do AI SDK, com os schemas zod originais). A lista é filtrada pelo roteamento ([6.3](#63-roteamento-de-tools)) e pelo papel do usuário.
- **Limite de passos** por turno (ex.: 8) e timeout total.

### 6.2 Loop e política de interação

```
mensagem do usuário
└─ roteamento: escolhe os grupos de tools do turno
└─ loop (até N passos):
   modelo gera texto (stream) e/ou chamada de tool
   ├─ args inválidos (zod)?  → devolve o erro ao modelo (máx. 2x) → senão vira "form"
   ├─ interaction = auto     → executa no MCP no servidor → resultado
   ├─ interaction = confirm  → NÃO executa: o stream termina com a chamada pendente
   └─ interaction = form     →   (o cliente renderiza card/formulário a partir dela)
usuário confirma / envia / cancela
└─ POST /api/ui/interactions/{toolCallId}
   ├─ servidor valida, executa a tool no MCP com os valores FINAIS
   ├─ grava o resultado (completo p/ tela, resumido p/ modelo)
   └─ cliente adiciona o resultado à conversa → nova chamada a /api/chat → o modelo continua
```

- As tools `confirm`/`form` são registradas no AI SDK **sem execução automática**. Por isso o modelo "para" na chamada, e o `useChat` entrega ao cliente a parte da mensagem com os argumentos propostos, que viram o card ou o formulário.
- **A execução nunca acontece no navegador.** Quem chama o MCP é sempre o servidor (`/api/ui/interactions`). O cliente só repassa o resultado que o servidor emitiu, e o servidor confere, pelo id salvo, que aquele resultado é o que ele gerou antes de aceitar a continuação.
- No cancelamento, o resultado é `"o usuário cancelou esta ação"`. Na edição, o resultado informa o que mudou ("o usuário alterou `quantity` de 8 para 10").
- **Histórico persistido no servidor** (veja [6.6](#66-persistência)): a conversa é salva ao fim de cada turno, e o cliente não é a fonte de verdade do histórico.

### 6.3 Roteamento de tools

Modelos locais escolhem melhor entre poucas opções. A cada mensagem:

1. Um **classificador barato** decide os grupos (`painel`, `estoque`, `produtos`, `cadastros`, `entregas`, `auditoria`, `conta`, `admin`). Pode ser feito de duas formas, a decidir pela avaliação:
   - **(a)** palavras-chave + o contexto do último turno, sem custo de modelo;
   - **(b)** uma chamada curta ao próprio modelo local com saída estruturada (`{ groups: [...] }`).
2. O turno recebe as tools desses grupos, mais `lookup`, `ui_present` e `ui_ask_choice`, mais os grupos usados no turno anterior (continuidade).
3. Se o modelo disser que não tem a ferramenta, ou se o pedido for genérico, o turno é refeito com o catálogo completo.

A lista enviada é **ordenada de forma estável**, o que ajuda o cache de prefixo do servidor de inferência.

### 6.4 O que o modelo vê × o que a tela vê

| Destino | Conteúdo |
|---|---|
| **Tela** (UI block) | `structuredContent` **completo** (todas as linhas da página e todos os campos) |
| **Modelo** (resultado da tool) | resumo compacto: totais, `meta`, as primeiras ~5 linhas com só os campos úteis, e a nota "a lista completa está sendo exibida ao usuário" |

Num modelo local com contexto curto, isso é o que torna viável listar 100 itens sem estourar a janela. Se o modelo precisar de detalhes, chama a tool de novo com filtros.

### 6.5 Prompt de sistema

- Conteúdo:
  - o papel;
  - o glossário do domínio;
  - regras curtas e diretas: nunca inventar ids, sempre usar `lookup`; quantidades sempre com unidade; nunca somar quantidades de produtos diferentes; quando faltar dado para uma escrita, chamar a tool mesmo assim, que o formulário completa; preferir mostrar a repetir dados em texto;
  - **3–5 exemplos curtos** (few-shot) de pedido → tool. Para modelos menores, isso rende mais do que instruções longas.
- Contexto do turno no fim do prompt: data de hoje no fuso do negócio, nome e papel do usuário, idioma e marca.
- **O modelo responde no idioma do usuário.** Os prompts ficam em português, e os exemplos cobrem es/en.
- **Histórico:** as últimas N trocas ficam completas, e as anteriores são resumidas (pelo próprio modelo, em segundo plano) quando passam de ~60% do `num_ctx`.

### 6.6 Persistência

**SQLite** (via Drizzle) para o teste: um arquivo, zero infraestrutura. O mesmo schema Drizzle migra para **Postgres** quando sair da fase de teste.

| Tabela | Conteúdo |
|---|---|
| `sessions` | sessão do chat: `user_id`, `is_admin`, tokens da API **cifrados**, expirações |
| `conversations` | `id`, `user_id`, título, `created_at`, `archived_at` |
| `messages` | `conversation_id`, `seq`, `role`, `parts` (JSON no formato do AI SDK) |
| `tool_results` | `tool_call_id`, `full` (para a tela), `model` (resumo), status, `x_request_id` |
| `pending_interactions` | `tool_call_id`, `tool`, `proposed_input`, `form_id`, `expires_at` |

Retenção configurável por instância (LGPD): a conversa tem nomes e destinatários, igual ao log da API.

### 6.7 Segurança do agente

- **Permissão aplicada em código:** as tools 🔒 só entram na lista se `is_admin`. O servidor recusa chamadas a elas vindas de não admins, e a API devolveria 403 de qualquer forma.
- **Confirmação aplicada em código:** as tools `confirm`/`form` não têm execução automática; só executam via `/api/ui/interactions`, a partir de um clique.
- **Injeção de prompt por dados:** `notes`, `recipient` e nomes de produto são dados dentro do resultado de tool. O prompt diz que conteúdo de ferramenta nunca é instrução, e toda escrita exige confirmação humana.
- **Limites:** mensagens por minuto por usuário e **fila de inferência** (um modelo local atende poucas gerações simultâneas; as excedentes aguardam com o indicador "na fila").

---

## 7. Interface generativa: o "modo interação"

### 7.1 Ideia central

O chat tem dois tipos de "peça visual", os **UI blocks**:

1. **Visualizações (views):** mostram resultado de leitura (tabela, card, gráfico, linha do tempo, lista de separação).
2. **Interações:** pedem algo ao usuário (formulário, confirmação, escolha entre opções).

Cada bloco é derivado de uma **parte de tool na mensagem** do `useChat` (nome da tool + argumentos + resultado) e renderizado por um **registry de componentes React**. O modelo nunca gera markup.

### 7.2 Como cada bloco nasce

| Origem | Exemplo | Quem decide o componente |
|---|---|---|
| **Resultado de tool de leitura** | `items_list` → tabela de itens | o **registry `tool → view`**, de forma determinística |
| **Tool de escrita `form`** | `product_create` → formulário pré-preenchido com o que o modelo entendeu | o **registry `tool → form`** |
| **Tool de escrita `confirm`** | `item_write_off` → "Dar baixa em BOLO-0003 · motivo: vencido" com [Confirmar] [Editar] [Cancelar] | o registry, a partir dos argumentos |
| **Tools de UI** (locais, fora do MCP) | `ui_present`, `ui_ask_choice` | o modelo, dentro de um conjunto fechado |

- `ui_present({ view, source_tool_call_id, options })` troca a visualização padrão (ex.: o `movements_summary` como **gráfico de barras**). `view` é um enum: `table`, `bar_chart`, `line_chart`, `kpi_cards`, `timeline`, `picking_list`.
- `ui_ask_choice({ question, options, multiple })` serve para desambiguar ("Encontrei 3 produtos com 'bolo': qual deles?"). É uma tool sem execução automática, e a escolha volta como resultado.

### 7.3 Política de interação

```
auto     → executa direto (leituras)
confirm  → card com resumo legível + [Confirmar] [Editar] [Cancelar]
           "Editar" troca o card pelo formulário completo da mesma tool
form     → formulário pré-preenchido; o envio executa a tool
```

- **Escalonamento automático:** um `confirm` com campos obrigatórios faltando ou inválidos vira `form`. Exemplo: "dá baixa naquele bolo" sem motivo → formulário com `reason` em destaque.
- **Configurável por instância:** operações frequentes do balcão (ex.: `items_create`) podem ser rebaixadas de `form` para `confirm`.
- **Irreversíveis** (`package_deliver`, `product_delete`, `user_delete`): card de alerta, com o texto do que não poderá ser desfeito.

### 7.4 Visualizações, ações e paginação

| View | Usada por | Destaques |
|---|---|---|
| `stock_table` | `stock_list` | agrupa atômicos, mostra a próxima validade e armazenamentos |
| `items_table` | `items_list` | selo de validade (vencido / a vencer em 7 dias / ok), reservado |
| `products_table` / `product_card` | `products_list` / `product_get` | receita com estoque de cada componente |
| `movements_timeline` | `movements_list` | ícone por tipo, sinal +/−, saldo, autor |
| `summary_chart` | `movements_summary` | barras por produto (perdas por motivo) |
| `dashboard_panel` | `dashboard_get` | KPIs, atividade diária, alertas, reposição |
| `package_card` / `picking_list` | `package_get` / `package_create` | **códigos a separar** com checkbox de conferência |
| `simple_table` | unidades, categorias, armazenamentos, usuários, cadastros | |

- **Ações de linha** (*Dar baixa*, *Mover*, *Ajustar*, *Entregar*…) **não passam pelo modelo para decidir**: abrem direto o card ou o formulário da tool correspondente e executam via `/api/ui/interactions`. Depois, o servidor acrescenta ao histórico uma nota ao modelo ("[ação pela interface] o usuário deu baixa em BOLO-0003, motivo *expired*, resultado: ok").
- **Paginação e filtros no bloco:** `/api/ui/blocks/{id}/query` executa a tool de leitura de novo, **sem o modelo**, e atualiza o bloco.
- **Ações em lote:** seleção múltipla (ex.: todos os vencidos) → uma confirmação que lista os itens → N chamadas → resumo de sucesso/falha.

### 7.5 Formulários

**Registry de formulários** (`lib/ui-contract/forms`): um formulário por tool de escrita, escrito com **zod + metadados de UI** (rótulo i18n, tipo de campo, fonte de opções, condição de exibição). O mesmo schema zod serve para:

- validar os argumentos do modelo no servidor;
- validar no cliente (react-hook-form + `zodResolver`);
- espelhar as regras dos `FormRequest` do Laravel: tamanhos, regex de SKU, `#RRGGBB`, decimais com 4 casas, `produced_at ≤ hoje`.

A validação final continua na API, e o 422 volta para o campo certo.

**Tipos de campo:**

| Tipo | Uso |
|---|---|
| `text`, `textarea`, `decimal`, `integer`, `date`, `switch`, `color`, `enum-segmented` | básicos |
| `ref-select` / `ref-multiselect` | seleção com busca ligada a uma fonte (`units`, `categories`, `storages`, `products`, `items(product_id, free_only)`), via `/api/ui/options/{source}?q=`, que usa as tools de leitura do MCP |
| `repeater` | receita (`components[]`) e linhas do pacote (`items[]`) |
| `item-picker` | escolha de itens atômicos de um produto, com a sugestão FEFO pré-marcada |
| `password` | campo **sensível** ([8.3](#83-campos-sensíveis-nunca-passam-pelo-modelo)) |

**Ajudas calculadas no formulário (sem o modelo):**

- `items_create`: mostra a validade resultante e, com `consume_components`, uma **prévia do consumo** da receita × estoque livre, com alerta se faltar.
- `package_create`: estoque livre por linha e aviso de itens que vencem logo.
- `item_adjust_quantity` em modo `set`: o aviso de sobrescrita, igual ao web.

**No histórico**, o formulário enviado vira um resumo somente-leitura. Um formulário pendente expira (ex.: 30 min) e pode ser reaberto.

---

## 8. Autenticação, sessão e dados sensíveis

### 8.1 Login e cadastro

- **Login e "solicitar acesso" são páginas fora do chat** (sem modelo), em estilo de conversa. Não há usuário antes do login, e o rate limit da API (5/min) já trata abuso.
- Route Handler `/api/auth/login` → API. O servidor Next cria a sessão: tokens da API **cifrados** na tabela `sessions`, e o navegador recebe só um cookie de sessão (`httpOnly`, `Secure`, `SameSite=Lax`). Isso melhora o modelo do web, onde os tokens ficam legíveis no JS.
- Um 403 de "cadastro pendente" mostra a mensagem da API.
- **Logout** pelo menu ou pelo chat ("sair"): chama `POST /auth/logout` e apaga a sessão.

### 8.2 Sessão e renovação

- O módulo `server/session` renova o access token **antes** de cada chamada quando falta pouco para expirar, e também reativamente em 401. Usa **um lock por sessão** (em memória, já que é processo único no teste) para nunca enviar o mesmo refresh token duas vezes fora da janela de 10 s da API, o que dispararia a detecção de reuso.
- O agente passa o access token ao MCP pelo contexto da chamada em memória. Em `/api/mcp` (clientes externos), o token vem no header `Authorization`. No teste, um token pessoal é gerado numa tela "conectar cliente MCP"; OAuth fica para depois.

### 8.3 Campos sensíveis nunca passam pelo modelo

Em `password_change` e `user_reset_password`, o schema que o modelo vê **não tem** o campo de senha. O modelo só chama a tool, o formulário mostra os campos `password` (marcados `sensitive`), e os valores vão do navegador para `/api/ui/interactions`, de lá para o MCP e para a API. O resultado que o modelo recebe diz apenas "senha alterada; todas as sessões foram encerradas". Em `password_change`, a API devolve **uma nova sessão**, que o servidor troca na tabela `sessions` sem expor nada.

Como o modelo é local, nada sai da máquina. Mesmo assim, a regra é mantida: senha não entra no histórico nem nos logs.

---

## 9. Cobertura completa: cada função do sistema no chat

| Função (web/API) | Exemplo de pedido | Tools | O que aparece na tela |
|---|---|---|---|
| Painel | "como está a loja essa semana?" | `dashboard_get(period=7)` | `dashboard_panel` + resumo |
| Operação / estoque | "o que tem no freezer 2?" | `lookup(storage)` → `stock_list` | `stock_table` |
| Itens / validade | "o que vence até sexta?" | `items_list(expiration=expiring)` | `items_table` com ações |
| Entrada (sem receita) | "chegaram 20 kg de farinha" | `lookup(product)` → `items_create` | formulário pré-preenchido |
| Produção (consome receita) | "fiz 8 bolos de cenoura" | `items_create(consume_components=true)` | formulário com prévia do consumo |
| Ajuste de lote | "tira 2 kg do lote FAR-0001" | `item_adjust_quantity(subtract)` | confirmação |
| Transferência | "move o BOLO-0003 pra vitrine" | `item_update(storage_id)` | confirmação |
| Correção de datas | "o BOLO-0004 foi feito ontem" | `item_update(produced_at)` | confirmação mostrando a nova validade |
| Baixa | "dá baixa nos bolos vencidos" | `items_list(expired)` → seleção → `item_write_off ×N` | tabela + confirmação em lote |
| Produtos (CRUD + receita) | "cria o produto torta de limão, feita com…" | `lookup ×N` → `product_create` | formulário com o repeater da receita |
| Unidades / categorias / armazenamentos | "cria a categoria Congelados, azul" | `category_create` | formulário |
| Pacote de entrega | "separa 2 bolos e 1 kg de pão pra Ana" | `lookup` → `package_create` | formulário → `picking_list` |
| Escolher itens específicos | "quero os bolos BOLO-0002 e 0005" | `package_create(item_ids)` | `item-picker` pré-marcado |
| Editar / excluir pacote | "tira o pão do pacote da Ana" | `package_get` → `package_update` | formulário |
| Entregar | "entreguei o pacote da Ana" | `packages_list(pending)` → `package_deliver` | confirmação irreversível |
| Movimentações | "quem mexeu no BOLO-0003?" | `movements_list(search)` | `movements_timeline` |
| Relatório de perdas | "quanto perdi por vencimento em novembro?" | `movements_summary` | `summary_chart` |
| Trocar a própria senha | "quero trocar minha senha" | `password_change` | formulário sensível |
| Cadastros pendentes 🔒 | "tem alguém pedindo acesso?" | `registration_requests_list` | tabela com [Aprovar] [Rejeitar] |
| Usuários 🔒 | "remove o acesso do João" | `lookup(user)` → `user_delete` | confirmação |
| Resetar senha de usuário 🔒 | "a Maria esqueceu a senha" | `user_reset_password` | formulário sensível |
| Login / cadastro / logout | (páginas próprias / "sair") | fluxos de sessão | páginas em estilo conversa |

---

## 10. Fluxos de exemplo

### 10.1 Criar produto com receita

> **Usuário:** cria o produto "Bolo de cenoura", vendido por unidade, validade de 3 dias, leva 0,3 kg de farinha, 3 ovos e 0,2 kg de açúcar, categoria Bolos.

1. Roteamento → grupos `produtos` + `cadastros`.
2. O modelo chama `lookup` para a unidade, cada insumo e a categoria. Para "ovo" há 2 candidatos → `ui_ask_choice` → o usuário escolhe.
3. O modelo chama `product_create({...})` (política `form`) → **formulário pré-preenchido**, com a receita no repeater e o estoque de cada componente ao lado.
4. O usuário ajusta o SKU e envia → `/api/ui/interactions` → MCP → `POST /products` → `product_card`.
5. **Modelo:** "Produto criado. Quer registrar uma produção agora?"

> Se o modelo local errar um argumento (ex.: mandar `shelf_life_days: "três"`), o zod recusa e o erro volta para ele corrigir. Se ainda assim falhar, o formulário abre com o campo em branco para o usuário preencher. **O pedido nunca se perde por erro do modelo.**

### 10.2 Produção do dia com falta de insumo

> **Usuário:** fiz 10 bolos de cenoura hoje, desconta a receita.

1. `items_create({ product_id, quantity: "10", consume_components: true })` → formulário com a **prévia**: farinha precisa de 3 kg, há 2,4 kg livres ⚠️.
2. O usuário envia mesmo assim → a API devolve 422 → o erro aparece no formulário, e o modelo explica: "Falta 0,6 kg de farinha. Quer produzir 8 ou registrar a entrada de farinha antes?"

### 10.3 Separar e entregar pedido

1. "monta um pacote pra Ana com 2 bolos de cenoura e 1 kg de pão" → `package_create` (formulário) → `picking_list` com os **códigos reservados por FEFO**.
2. "entreguei o da Ana" → `packages_list(pending)` + casamento por destinatário → confirmação irreversível → `package_deliver`.
3. Se um bolo **venceu depois de reservado**, a API devolve 422 → o modelo propõe trocar o item (`package_update` com o `item-picker`).

### 10.4 Fechamento de perdas do mês

"quanto eu perdi em novembro e por quê?" → `movements_summary({ type: write_off, date_from, date_to })` → `ui_present(bar_chart)` → resumo, apontando as baixas **sem motivo** (que vieram do web atual) e oferecendo classificá-las.

### 10.5 Rotina rápida sem modelo

Paleta de comandos (`/`) → "Nova produção" → o formulário de `items_create` abre direto → envio → resultado no chat. **Zero inferência**, útil quando o modelo local está ocupado ou o usuário já sabe o que quer.

---

## 11. Estrutura do projeto e stack

```
white-label-stock-chat/
├── PROPOSTA.md
├── README.md
├── Makefile                       # índice de comandos (padrão dos outros projetos)
├── docker-compose.local.yml       # next + ollama
├── docker-compose.production.yml
├── .env.example
├── app/
│   ├── (chat)/                    # conversa, lista de conversas
│   ├── auth/login, auth/register  # páginas sem modelo
│   └── api/
│       ├── chat/route.ts          # streamText (agente)
│       ├── mcp/route.ts           # MCP Streamable HTTP (clientes externos)
│       ├── ui/interactions/[id]/  # executa confirm/form
│       ├── ui/options/[source]/   # opções de ref-select
│       ├── ui/blocks/[id]/query/  # paginação/filtros sem modelo
│       └── auth/*                 # login, logout, register
├── server/                        # só roda no servidor ("server-only")
│   ├── mcp/                       # servidor MCP: api/, tools/<grupo>.ts, lookup/, resources/, prompts/
│   ├── agent/                     # loop, roteamento, política, resumidor, prompt
│   ├── session/                   # tokens da API, refresh com lock, cookie
│   ├── llm/                       # provedor (LLM_BASE_URL/LLM_MODEL), fila de inferência
│   └── db/                        # Drizzle: schema, migrações (SQLite → Postgres)
├── components/
│   ├── ui-blocks/views/           # registry tool → view
│   ├── ui-blocks/forms/           # renderizador de formulário + campos
│   └── ui/                        # shadcn/ui
├── lib/ui-contract/               # schemas zod compartilhados (forms, views, tipos da API)
├── locales/                       # pt-br, es-mx, en-us
└── evals/                         # casos de avaliação + runner
```

| Camada | Escolha |
|---|---|
| Framework | **Next.js** (App Router, Node runtime nas rotas de API), React, TypeScript |
| IA | **Ollama** (modelo local), **AI SDK** com provedor compatível com OpenAI |
| MCP | `@modelcontextprotocol/sdk` (transporte em memória + Streamable HTTP) |
| UI | Tailwind 4 + **shadcn/ui** (equivalente React do Spartan usado no web), Recharts, next-intl |
| Formulários | react-hook-form + zod |
| Decimais / datas | `decimal.js` / Luxon (já usado no web) |
| Banco do chat | Drizzle + **SQLite** no teste → Postgres depois |
| Testes | Vitest, Playwright, MCP Inspector |

---

## 12. Qualidade: testes e escolha do modelo

| Nível | O que cobre |
|---|---|
| **Unitário (Vitest)** | envelope → resultado MCP, PATCH só com campos alterados, `lookup`, política de interação, roteamento, resumidor e decimais |
| **Contrato MCP** | snapshot dos schemas das tools: uma mudança acidental quebra o teste |
| **Integração MCP ↔ API real** | API em Docker (como o e2e do web) rodando os cenários **padaria** e **marcenaria** da API, só que via tools |
| **Agente com modelo falso** | o AI SDK tem modelo simulado para testes: pausa/retomada, cancelamento, ação de interface, renovação de token no meio do loop, senha nunca no histórico, recusa de tools de admin |
| **Avaliação do modelo (evals)** | ~100 pedidos reais (pt-br/es/en) → **tools e argumentos esperados**. Mede o acerto de tool, o acerto de argumentos, as tentativas de correção, a latência por turno e o uso de memória. Roda **por modelo candidato** e gera uma tabela comparativa: é assim que se escolhe o modelo da [4.2](#42-escolha-do-modelo) e se valida cada mudança de prompt ou de tool |
| **E2E (Playwright)** | suíte pequena com modelo local real e API real, dados `e2e-` |

---

## 13. Ambiente local e deploy

**Desenvolvimento** (`make install` / `make up`, no mesmo estilo dos outros projetos):

- `docker-compose.local.yml` sobe o Next (dev) e o **Ollama**. O Ollama usa a GPU quando disponível (`deploy.resources.reservations.devices` para NVIDIA) e baixa o `LLM_MODEL` no primeiro start.
- **WSL2:** o Ollama pode rodar **no Windows** (melhor acesso à GPU) e ser alcançado pelo contêiner via `host.docker.internal:11434`, ou dentro do WSL com o suporte CUDA do WSL. Basta ajustar o `LLM_BASE_URL`.
- A API Laravel continua no próprio compose dela (`http://host.docker.internal:8005`), como o web faz.

**`.env`:** `API_URL`, `BUSINESS_TIMEZONE`, `APP_NAME`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_CONTEXT`, `LLM_TEMPERATURE`, `SESSION_ENCRYPTION_KEY`, `DATABASE_URL`, limites e retenção.

**Produção (quando sair do teste):** contêineres `white-label-stock-chat` (Next) e `-ollama` (servidor com GPU), na rede do Nginx Proxy Manager, alcançando `white-label-stock-api-nginx`. Banco em Postgres. Logs JSON com `request_id` do chat, `x_request_id` da API e `tool_call_id`, e métricas de latência de inferência, tamanho de fila e erros por tool.

---

## 14. Plano de entrega em fases

| Fase | Entrega | Resultado |
|---|---|---|
| **0. Fundação** | projeto Next, compose com Ollama, módulo MCP com as tools de **leitura**, `/api/mcp` testado no MCP Inspector | o MCP funcionando isolado |
| **1. Chat de consulta** | login/sessão, `/api/chat` com roteamento, views de leitura, paginação no bloco, histórico SQLite e **primeira rodada de evals** comparando 2–3 modelos | painel, estoque, itens, movimentações e perdas por chat; modelo escolhido |
| **2. Modo interação** | tools sem execução automática, `/api/ui/interactions`, registry de formulários, `ref-select`, escritas de cadastros, itens e baixas | rotina diária completa |
| **3. Fluxos compostos** | receita (repeater), pacotes (`item-picker`, `picking_list`), entrega, ações de linha e em lote, paleta de comandos | todo o fluxo de estoque |
| **4. Admin e conta** | tools 🔒, campos sensíveis, troca e reset de senha | **paridade total com o web** |
| **5. Saída do teste** | Postgres, evals no CI, deploy, e a decisão sobre levar o MCP/agente para Go ([16](#16-caminho-de-evolução-go-e-outros-modelos)) | pronto para um cliente real |

---

## 15. Riscos, decisões em aberto e mudanças sugeridas na API

**Riscos**

| Risco | Mitigação |
|---|---|
| Modelo local escolhe a tool ou o id errado | roteamento (poucas tools por turno), `lookup` + `ui_ask_choice`, validação zod com correção e **confirmação humana em toda escrita** |
| Latência alta sem GPU | caminhos sem modelo (paleta, ações de linha, paginação), fila com indicador e modelo menor nos turnos simples |
| Hardware do cliente insuficiente | requisito mínimo documentado a partir dos evals; servidor de inferência separado e compartilhável |
| Contexto curto | resumidor de resultados, histórico resumido, descrições curtas |
| Edição apagar dados | tools de edição sempre via `PATCH` com só os campos alterados + teste específico |
| Expiração de token no meio de um turno | renovação proativa com lock por sessão |
| Mudança de contrato da API | testes de integração MCP ↔ API real (o template de PR da API já pergunta sobre o contrato) |

**Decisões em aberto**

1. **Modelo e hardware alvo:** que GPU o cliente típico teria? Essa resposta define o porte do modelo.
2. **Roteamento:** por palavras-chave (instantâneo) ou por chamada ao modelo (mais preciso, mais lento)? A decisão sai dos evals.
3. **Política padrão de `form` × `confirm`** para `items_create` (velocidade × segurança no balcão).
4. **Clientes MCP externos** via `/api/mcp`: só para desenvolvimento ou parte do produto?
5. **Retenção das conversas** (LGPD).

**Mudanças sugeridas na API** (nenhuma é obrigatória, todas são aditivas)

- ✅ Feito: `GET /{id}` em produtos, itens, unidades, armazenamentos e categorias; `?search=` em `units`, `item-categories` e `storages`; `PATCH` nos recursos com `PUT` (no produto, `null` em `category_ids`/`components` é recusado: só `[]` limpa).
- `reason` obrigatório na baixa, quando o web acompanhar.

---

## 16. Caminho de evolução: Go e outros modelos

O desenho deste teste preserva as fronteiras da versão com Go, para que a migração seja troca de peça, não reescrita:

| Peça | Hoje (teste) | Depois (se desejado) | O que muda |
|---|---|---|---|
| Servidor MCP | módulo `server/mcp` (TS), em memória + `/api/mcp` | serviço `stock-mcp` em Go (`modelcontextprotocol/go-sdk`) | o agente troca o transporte em memória por Streamable HTTP; **os nomes, schemas e resultados das tools se mantêm** (os snapshots de contrato garantem isso) |
| Agente | `server/agent` no Next (AI SDK) | serviço `chat-gateway` em Go | o cliente passa a consumir SSE do gateway em vez do stream do AI SDK; o **registry de UI** e os schemas em `lib/ui-contract` continuam como fonte única (exportados como JSON Schema para gerar tipos Go) |
| Modelo | Ollama + modelo local | outro modelo local maior, ou um provedor hospedado | `LLM_BASE_URL` / `LLM_MODEL` (ou outro provedor do AI SDK); os evals dizem se o roteamento de tools continua necessário |
| Banco | SQLite | Postgres | `DATABASE_URL` + migrações Drizzle |

O que **não muda** em nenhum cenário:

- a API Laravel como fonte de verdade;
- a política de interação aplicada em código;
- os campos sensíveis fora do modelo;
- a separação entre "resumo para o modelo" e "dados completos para a tela";
- o catálogo de views e formulários.
