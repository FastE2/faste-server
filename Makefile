.PHONY: help install dev start start-debug start-prod build clean lint format test test-watch test-cov test-e2e \
	prisma-generate prisma-migrate prisma-deploy prisma-studio \
	seed-roles seed-permissions seed-divisions \
	openapi postman \
	docker-up docker-down docker-logs

COMPOSE_LOCAL = docker compose -f docker-compose.local.yml

help: ## Show available make targets
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	npm install

dev: ## Generate Prisma client and start dev server in watch mode
	npx prisma generate && npm run dev

start: ## Start application
	npm run start

start-debug: ## Start application in debug watch mode
	npm run start:debug

start-prod: ## Start built production application
	npm run start:prod

build: ## Generate Prisma client and build application
	npm run build

clean: ## Remove build artifacts
	rm -rf dist

lint: ## Run ESLint with auto-fix
	npm run lint

format: ## Format code with Prettier
	npm run format

test: ## Run unit tests
	npm run test

test-watch: ## Run unit tests in watch mode
	npm run test:watch

test-cov: ## Run unit tests with coverage
	npm run test:cov

test-e2e: ## Run end-to-end tests
	npm run test:e2e

prisma-generate: ## Generate Prisma client
	npx prisma generate

prisma-migrate: ## Run Prisma migrations in dev
	npx prisma migrate dev

prisma-deploy: ## Apply pending Prisma migrations (prod)
	npx prisma migrate deploy

prisma-studio: ## Open Prisma Studio
	npx prisma studio

seed-roles: ## Seed base roles and admin user
	npx ts-node scripts/create-base-role.ts

seed-permissions: ## Sync permissions into database
	npm run create:permissions

seed-divisions: ## Seed Vietnam administrative divisions
	npx ts-node scripts/seed-vn-division.ts

openapi: ## Generate OpenAPI specification
	npm run generate:openapi

postman: ## Generate Postman collection from OpenAPI
	npm run generate:postman

docker-up: ## Start local Docker services (RabbitMQ, Elasticsearch, Kibana, server)
	$(COMPOSE_LOCAL) up -d

docker-down: ## Stop local Docker services
	$(COMPOSE_LOCAL) down

docker-logs: ## Tail local Docker service logs
	$(COMPOSE_LOCAL) logs -f
