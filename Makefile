.PHONY: run secure vulnerable run-stop secure-stop vulnerable-stop stop run-reset secure-reset vulnerable-reset \
	run-seed secure-seed vulnerable-seed secure-logs vulnerable-logs run-logs logs test \
	integration-secure integration-vulnerable

SECURE_COMPOSE = docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml
VULNERABLE_COMPOSE = docker compose -p mec-ss-2026-a2-vulnerable -f compose.yaml -f compose.vulnerable.yaml
RUN_COMPOSE = docker compose -p mec-ss-2026-a2 -f compose.yaml
BROWSER ?= open

run:
	@APP_VARIANT=combined VITE_APP_VARIANT=combined $(RUN_COMPOSE) up --build -d
	@ready=0; for i in $$(seq 1 60); do if curl -fsS http://localhost:5173 >/dev/null 2>&1; then ready=1; break; fi; sleep 1; done; test $$ready -eq 1
	@$(BROWSER) http://localhost:5173
	@echo "Combined application is available at http://localhost:5173"

secure:
	@DB_HOST_PORT=5432 BACKEND_HOST_PORT=3000 FRONTEND_HOST_PORT=5173 $(SECURE_COMPOSE) up --build -d
	@ready=0; for i in $$(seq 1 60); do if curl -fsS http://localhost:5173 >/dev/null 2>&1; then ready=1; break; fi; sleep 1; done; test $$ready -eq 1
	@$(BROWSER) http://localhost:5173
	@echo "Secure application is available at http://localhost:5173"

vulnerable:
	@DB_HOST_PORT=55433 BACKEND_HOST_PORT=3002 FRONTEND_HOST_PORT=5174 $(VULNERABLE_COMPOSE) up --build -d
	@ready=0; for i in $$(seq 1 60); do if curl -fsS http://localhost:5174 >/dev/null 2>&1; then ready=1; break; fi; sleep 1; done; test $$ready -eq 1
	@$(BROWSER) http://localhost:5174
	@echo "Vulnerable application is available at http://localhost:5174"

run-stop:
	$(RUN_COMPOSE) down

secure-stop:
	$(SECURE_COMPOSE) down

vulnerable-stop:
	$(VULNERABLE_COMPOSE) down

stop: run-stop secure-stop vulnerable-stop

run-reset:
	$(RUN_COMPOSE) down -v

run-seed:
	$(RUN_COMPOSE) exec -T backend npm run seed
	$(RUN_COMPOSE) exec -T backend npm run seed:books

secure-reset:
	$(SECURE_COMPOSE) down -v

vulnerable-reset:
	$(VULNERABLE_COMPOSE) down -v

secure-seed:
	$(SECURE_COMPOSE) exec -T backend npm run seed
	$(SECURE_COMPOSE) exec -T backend npm run seed:books

vulnerable-seed:
	$(VULNERABLE_COMPOSE) exec -T backend npm run seed
	$(VULNERABLE_COMPOSE) exec -T backend npm run seed:books

secure-logs:
	$(SECURE_COMPOSE) logs -f

vulnerable-logs:
	$(VULNERABLE_COMPOSE) logs -f

run-logs:
	$(RUN_COMPOSE) logs -f

logs: secure-logs

test:
	cd backend && npm test
	cd frontend && npm run lint && npm run build

integration-secure:
	cd backend && SECURE_BASE_URL=http://localhost:3000 npm run test:integration:secure

integration-vulnerable:
	cd backend && VULNERABLE_BASE_URL=http://localhost:3002 npm run test:integration:vulnerable
