-include .env

MAKEFLAGS += --no-print-directory

DOCKERFILE := docker-compose.${APP_ENV}.yml
COMPOSE := docker compose -f $(DOCKERFILE)$(if $(gpu), -f docker-compose.gpu.yml)
APP_NAME := white-label-stock-chat-front
OLLAMA_NAME := white-label-stock-chat-ollama

check-env:
	@test -f .env || (echo "Arquivo .env não encontrado. Rode: cp .env.example .env" && exit 1)
	@test -n "$(APP_ENV)" || (echo "APP_ENV não definido no .env." && exit 1)
	@docker network inspect $(STOCK_API_NETWORK) > /dev/null 2>&1 || (echo "Rede $(STOCK_API_NETWORK) não encontrada: suba a white-label-stock-api antes." && exit 1)

f :=
art:
	@cat configs/scripts/arts/${f}.txt
	@echo

echo-system:
	@make art f=system

build:
	@$(COMPOSE) build --no-cache

install-deps:
	@$(COMPOSE) run --rm --no-deps $(APP_NAME) npm install

db-migrate:
	@$(COMPOSE) exec $(APP_NAME) npm run db:migrate

model-pull:
	@docker exec $(OLLAMA_NAME) ollama pull $(LLM_MODEL)

logs:
	@docker logs $(APP_NAME)

watch:
	@$(COMPOSE) up

clear-up:
	@$(COMPOSE) up -d

up:
	@make clear-up
	@make echo-system

down:
	@$(COMPOSE) down

restart:
	@make down
	@make up

c :=
exec:
	@$(COMPOSE) exec $(APP_NAME) $(c)

in-front:
	@$(COMPOSE) exec -it $(APP_NAME) /bin/sh

lint:
	@make exec c="npm run lint"

typecheck:
	@make exec c="npm run typecheck"

test:
	@make exec c="npm test"

test-integration:
	@$(COMPOSE) exec white-label-stock-chat-postgres sh -c 'psql -U $(POSTGRES_USER) -d $(POSTGRES_DB) -tc "SELECT 1 FROM pg_database WHERE datname = '"'"'$(POSTGRES_DB)_test'"'"'" | grep -q 1 || createdb -U $(POSTGRES_USER) $(POSTGRES_DB)_test'
	@$(COMPOSE) exec -e POSTGRES_DB=$(POSTGRES_DB)_test $(APP_NAME) npm run test:integration

test-coverage-api:
	@make exec c="npm run test:coverage-api"

test-eval:
	@make exec c="npm run test:eval"

test-e2e:
	@docker run --rm --network host -v "$(PWD)":/app -w /app --user $$(id -u):$$(id -g) -e HOME=/tmp mcr.microsoft.com/playwright:v1.66.0-noble npx playwright test

s :=
t :=
m :=
step:
	@echo
	@echo "█▓▒░ \033[38;2;255;196;12m[$(s)/$(t)]\033[0m $(m)"
	@echo

last-step:
	@echo
	@echo "░▒▓█ \033[38;2;22;198;12mWhite Label Stock Chat\033[0m working!!!"
	@echo
	@echo "\033[38;2;170;0;255m🞮\033[0m Vinícius Nolêto"
	@echo "\033[38;2;170;0;255m🞉\033[0m LinkedIn: \033[38;2;88;166;255mhttps://www.linkedin.com/in/vin%C3%ADcius-nol%C3%AAto-de-ara%C3%BAjo\033[0m"
	@echo

install: check-env
	@make echo-system
	@make step s=1 t=6 m="Building the Docker image..."
	@make build
	@make step s=2 t=6 m="Installing dependencies (npm install)..."
	@make install-deps
	@make step s=3 t=6 m="Starting the containers..."
	@make clear-up
	@make step s=4 t=6 m="Running database migrations..."
	@make db-migrate
	@make step s=5 t=6 m="Downloading the local model ($(LLM_MODEL))..."
	@make model-pull
	@make step s=6 t=6 m="Finishing installation..."
	@make last-step
