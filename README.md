# StockFlow · Chat

Chat de IA para operar **todo** o estoque do StockFlow (`white-label-stock-api`) conversando. O modelo roda localmente (Ollama) e fala com a API por um servidor **MCP**; resultados viram tabelas e cartões, e toda alteração passa por um **formulário** ou uma **confirmação** que o próprio usuário envia.

Visual igual ao `white-label-stock-web` (marca, paleta, esteira, faixas de alerta) e padrões de código do `white-label-utility-list` (regras em `.agents/rules`, ver `AGENTS.md`).

## Pré-requisitos

- Docker com Compose.
- A API de estoque rodando (`white-label-stock-api`), com a rede `white-label-stock-api-network`.
- ~6 GB livres para o modelo `qwen3:8b` (perfil "máquina modesta" da `PROPOSTA.md`). Roda em CPU; com GPU NVIDIA e `nvidia-container-toolkit`, use `gpu=1`.

## Subir

```bash
cp .env.example .env
make install        # build, dependências, migrações e download do modelo
make up             # http://localhost:3030  (gpu=1 para usar a GPU)
```

Entre com um usuário da API de estoque.

## Como funciona

```
Navegador ──NDJSON──▶ Next (route handlers) ──▶ agente ──▶ LLM local (Ollama, OpenAI-compatible)
                                 │                  └──▶ cliente MCP (em memória) ──▶ servidor MCP ──▶ API de estoque
                                 └──▶ Postgres (conversas, mensagens, blocos)
```

- **Leituras** executam na hora e aparecem como visualização (painel, estoque, itens, produtos, entregas, movimentações...), com paginação e ações por linha.
- **Escritas** param num bloco pendente: confirmação quando os dados estão completos e válidos, formulário quando falta algo. Ids que o modelo inventar são descartados antes de chegar à tela.
- Botões das visualizações (editar, excluir, produzir, entregar...) chamam as ferramentas direto, sem passar pelo modelo.
- `POST /api/mcp` expõe o mesmo servidor MCP para clientes externos (Bearer = access token da API).

## Comandos

| Comando | |
|---|---|
| `make up` / `make down` / `make restart` | Containers |
| `make lint` / `make typecheck` | Qualidade |
| `make test` | Unitários |
| `make test-integration` | Rotas com Postgres de teste e API/LLM simulados |
| `make test-coverage-api` | Todas as ferramentas contra a API real (`COVERAGE_API_*` no `.env`) |
| `make test-eval` | Escolha de ferramenta do modelo local |
| `make test-e2e` | Telas no navegador (Playwright em Docker) |
| `make model-pull` | Baixa/atualiza o modelo de `LLM_MODEL` |

## Configuração do modelo

Qualquer servidor compatível com `/v1/chat/completions` e tool calling serve (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`). `LLM_NO_THINK=true` desliga o raciocínio do Qwen3 (respostas mais rápidas); `LLM_MAX_STEPS` limita as chamadas de ferramenta por mensagem.
