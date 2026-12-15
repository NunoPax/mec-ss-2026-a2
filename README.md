# MEC SS — Assignment 2

This repo contains the React, Node.js, and PostgreSQL app for Assignment 2, Secure Software 2026/2027.

# Developed by:

- Nuno Paz — 2002019633

The application has two Docker variants. The included Makefile commands use separate Compose projects and host ports, so both variants can run side by side:

- **Secure** — exposes the protected implementations.
- **Vulnerable** — exposes the intentionally vulnerable implementations used for the security exercises.

For shorter commands, use the included Makefile:

```sh
make secure
make vulnerable
make stop
```

## Requirements

- Docker Desktop or Docker Engine
- Docker Compose v2 (`docker compose`)

## Run the secure app

From the repository root:

```sh
make secure
```

Open the frontend at [http://localhost:5173](http://localhost:5173). 

To stop the secure variant directly:

```sh
docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml down
```

## Run the vulnerable app

Run the vulnerable variant with:

```sh
make vulnerable
```

Open the frontend at [http://localhost:5174](http://localhost:5174).

Stop the vulnerable variant with:

```sh
docker compose -p mec-ss-2026-a2-vulnerable -f compose.yaml -f compose.vulnerable.yaml down
```

The secure variant uses host ports `5173`, `3000`, and `5432` for the frontend, backend, and database. The vulnerable variant uses `5174`, `3002`, and `55433`. Container-to-container ports remain `5173`, `3000`, and `5432`.

To remove the database volume and recreate the database from the schema, use `down -v`. This will delete the local database data:

```sh
docker compose -p mec-ss-2026-a2-vulnerable -f compose.yaml -f compose.vulnerable.yaml down -v
```

## Credentials

The seeded demo account is:

```text
Username: estudante
Password: password123
```

After the selected variant is running, the seed commands can be executed inside the backend container:

```sh
docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml exec backend npm run seed
docker compose -p mec-ss-2026-a2-secure -f compose.yaml -f compose.secure.yaml exec backend npm run seed:books
```

For the vulnerable variant, replace `mec-ss-2026-a2-secure` and `compose.secure.yaml` with `mec-ss-2026-a2-vulnerable` and `compose.vulnerable.yaml`.

## Application routes

For the secure variant:

- `/login` — secure login
- `/home` — application home page
- `/messages` — secure message submission and listing
- `/books` — secure book search with autocomplete
- `/reviews` — secure book reviews
- `/security` — security exercise register

For vulnerable variant:

- `/vulnerable/login` — vulnerable login exercises
- `/home` — vulnerable-variant home page
- `/vulnerable/messages` — stored XSS exercise
- `/vulnerable/messages/idor` — insecure direct object reference exercise
- `/vulnerable/books` — book-search SQL injection exercise
- `/vulnerable/reviews` — second-order SQL injection exercise
- `/vulnerable/admin` — missing authorization exercise
- `/security` — security exercise register


## Security exercises

Proofs of concept are documented in `exploits/`, and `/security` tracks exercise progress in the browser.

V-01 through V-12 are application specific exercise identifiers, not CVE numbers.

## Security scanning

GitHub Actions runs two security jobs in `.github/workflows/security.yml`:

- Semgrep performs static analysis with its automatic ruleset.
- OWASP ZAP performs a baseline dynamic scan against the vulnerable Docker variant.

The vulnerable application is intentionally expected to produce findings. The workflow records the scan output without creating GitHub issues or failing only because an exercise is present.

## Tests and linting

Linting runs for the frontend and backend in `.github/workflows/lint.yml`. The test workflow runs backend unit tests, builds the frontend, and runs two integration journeys against each Docker variant.

Run the unit tests locally:

```sh
cd backend
npm ci
npm test
```

The integration suites require the matching Compose variant to be running and seeded. From the backend directory, run:

```sh
SECURE_BASE_URL=http://localhost:3000 npm run test:integration:secure
VULNERABLE_BASE_URL=http://localhost:3002 npm run test:integration:vulnerable
```
