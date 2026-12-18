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
make secure-stop
make vulnerable-stop
```

The start targets open the corresponding frontend URL automatically.

Use the log targets when you want to follow container output:

```sh
make secure-logs
make vulnerable-logs
```

## Requirements

- Docker Desktop or Docker Engine
- Docker Compose v2 (`docker compose`)

## Run the secure app

From the repository root:

```sh
make secure
```

This starts the secure stack in the background and opens
[http://localhost:5173](http://localhost:5173) automatically.

To stop the secure variant:

```sh
make secure-stop
```

## Run the vulnerable app

Run the vulnerable variant with:

```sh
make vulnerable
```

This starts the vulnerable stack in the background and opens
[http://localhost:5174](http://localhost:5174) automatically.

Stop the vulnerable variant with:

```sh
make vulnerable-stop
```

On Linux, where the browser command is usually `xdg-open`, override the
default macOS browser command as follows:

```sh
BROWSER=xdg-open make secure
```

The secure variant uses host ports `5173`, `3000`, and `5432` for the frontend, backend, and database. The vulnerable variant uses `5174`, `3002`, and `55433`. Container-to-container ports remain `5173`, `3000`, and `5432`.

To remove a variant's database volume and recreate the database from the schema, use the matching reset target. This deletes that variant's local database data:

```sh
make secure-reset
make vulnerable-reset
```

## Credentials

The Compose startup automatically seeds the demo account and the sample books. The seeded demo account is:

```text
Username: estudante
Password: password123
```

The seed commands can also be run manually after the matching variant is running:

```sh
make secure-seed
make vulnerable-seed
```

The backend startup already performs both seed operations automatically.

## Application routes

For the secure variant:

- `/login` — secure login
- `/home` — application home page
- `/messages` — secure message submission and listing
- `/books` — secure book search with autocomplete
- `/reviews` — secure book reviews

For vulnerable variant:

- `/vulnerable/login` — vulnerable login exercises
- `/home` — vulnerable-variant home page
- `/vulnerable/messages` — stored XSS exercise
- `/vulnerable/messages/idor` — insecure direct object reference exercise
- `/vulnerable/books` — book-search SQL injection exercise
- `/vulnerable/reviews` — second-order SQL injection exercise
- `/vulnerable/admin` — missing authorization exercise

Shared supporting route:

- `/security` — security exercise register; this page tracks evidence progress and is separate from the assignment functionalities.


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
make test
```

The integration suites require the matching Compose variant to be running and seeded. From the repository root, run:

```sh
make integration-secure
make integration-vulnerable
```
