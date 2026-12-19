# MEC SS — Assignment 2

Secure Software 2026/2027 implementation by **Nuno Paz — 2002019633**.

The application uses one React frontend with MUI, one Node.js/Express backend, and one
PostgreSQL database. The vulnerable and secure implementations are presented
together and run in the same Docker Compose stack.

## Start the application

Requirements: Docker Desktop or Docker Engine with Docker Compose v2.

```sh
make run
```

This builds and starts the database, backend, and frontend, waits for the
frontend, and opens <http://localhost:5173>.
The backend startup also performs the user and book database seeding automatically.


The main lifecycle commands are:

```sh
make run-stop      # stop the application
make run-logs      # follow container logs
make run-seed      # rerun the demo data seed
make run-reset     # recreate the database volume
make stop          # stop all Compose modes
```

The reset command removes the local PostgreSQL volume.

## Demo account

The Compose startup automatically seeds the demo account and the sample books:

```text
Username: estudante
Password: password123
```

The secure login includes the MFA challenge. After the
password is accepted, use the secret with an authenticator app like Google Authenticator.
The seeded setup secret is `JBSWY3DPEHPK3PXP`.

## Application routes

After login, the combined UI provides:

- `/login` — vulnerable and secure authentication forms;
- `/home` — application home page;
- `/messages` — vulnerable and correct message forms followed by one shared output;
- `/books` — vulnerable and correct advanced book-search forms displayed side by side;
- `/reviews` — the additional review functionality;
- `/admin` — secure user administration, blocked for the normal `estudante` account;
- `/vulnerable/admin` — vulnerable administration with user creation;
- `/security` — local exercise progress register.


In combined mode, the Administration button opens the route matching the login
form that was used: secure login opens `/admin`, while vulnerable login opens
`/vulnerable/admin`. Log out before switching between the two login flows.


## Security exercises

Proofs of concept are documented in `exploits/`, and `/security` tracks exercise progress in the browser.

V-01 through V-12 are application specific exercise identifiers, not CVE numbers.

## Security scanning

GitHub Actions runs two security jobs in `.github/workflows/security.yml`:

- Semgrep performs static analysis with its automatic ruleset.
- OWASP ZAP performs a baseline dynamic scan against the vulnerable Docker variant.

Both jobs upload artifacts named `semgrep-results` and
`zap-results` that you can download.


## Local checks

GitHub Actions runs frontend and backend linting, backend unit tests, the
frontend build, secure and vulnerable integration journeys, Semgrep, and an
OWASP ZAP baseline scan. Isolated Compose overlays are used internally by the
automated jobs; the combined stack above is the normal manual environment.

```sh
make test
make integration-secure
make integration-vulnerable
```
