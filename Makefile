COMPOSE := docker compose -f infrastructure/docker-compose.yml
COMPOSE_DEV := $(COMPOSE) -f infrastructure/docker-compose.dev.yml

.PHONY: help dev dev-down build up down restart logs logs-once ps test client-build ci client-dev clean

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-12s %s\n", $$1, $$2}'

dev: ## Start the stack with hot reload; watches client/ and service/ (Ctrl+C to stop)
	$(COMPOSE_DEV) up --build --watch

dev-down: ## Stop the dev stack
	$(COMPOSE_DEV) down

build: ## Build all images
	$(COMPOSE) build

up: ## Build and start the production-like stack (client :4200, service :8080)
	$(COMPOSE) up -d --build

down: ## Stop the stack
	$(COMPOSE) down

restart: down up ## Restart the stack

logs: ## Follow logs
	$(COMPOSE) logs -f

logs-once: ## Print recent logs and exit (used by CI on failure)
	$(COMPOSE) logs --tail 200

ps: ## Show running containers
	$(COMPOSE) ps

test: ## Run .NET tests inside the SDK image
	docker build --target test service

client-build: ## Build the Angular production bundle inside Docker (fails on compile errors)
	docker build --target build client

ci: test client-build build ## Everything CI runs: tests, client build, all images

client-dev: ## Run Angular dev server (proxies /api to localhost:8080)
	cd client && npm install && npx ng serve

clean: ## Stop the stack and remove images/volumes
	$(COMPOSE) down --rmi local -v
