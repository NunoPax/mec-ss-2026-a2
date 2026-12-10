.PHONY: secure vulnerable stop logs

secure:
	DB_HOST_PORT=5432 BACKEND_HOST_PORT=3000 FRONTEND_HOST_PORT=5173 docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml up --build

vulnerable:
	DB_HOST_PORT=55433 BACKEND_HOST_PORT=3002 FRONTEND_HOST_PORT=5174 docker compose -p mec-ss-2026-a2-vulnerable -f compose.yaml -f compose.vulnerable.yaml up --build

stop:
	docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml down
	docker compose -p mec-ss-2026-a2-vulnerable -f compose.yaml -f compose.vulnerable.yaml down

logs:
	docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml logs -f
