# Organização de arquivos

Não existe pasta `src/`: os aliases `@/src/*` e `@/*` apontam para a raiz (`tsconfig.json`).

## Módulos (`resources/{módulo}/`)

Nome do módulo no singular (kebab-case se composto: `list-field`); subpastas no plural:

| Pasta | Conteúdo | Regra |
|---|---|---|
| `enums/`, `models/`, `services/` | Lado client da API | `resources-services.md` |
| `logics/` | Ações do usuário (hook + UI) | `resources-logic.md` |
| `repositories/` | Acesso ao banco (só servidor) | `resources-repositories.md` |

## Componentes

| Situação | Local |
|---|---|
| Usado por várias rotas, sem relação com uma tela (inputs, tabela, layout) | `components/{form,utils,layout}/` |
| Usado só por uma rota (mesmo que uma logic dessa feature também importe) | `app/{rota}/_components/` |

Nunca crie em `components/` uma pasta com nome de rota/feature. Componente de rota importado de fora usa o alias absoluto (`@/src/app/(protected)/list/_components/DynamicRecordFields`), sem duplicar nem mover.

## Demais pastas

`app/` rotas e Route Handlers · `libs/` helpers de servidor e i18n · `db/` cliente, schema, migrações e scripts · `utils/` hooks e helpers do client · `shared/` tipos e constantes comuns · `locales/` traduções · `tests/{unit,integration,e2e}`.
