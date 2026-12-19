# Changelog

## [1.8.0] - 19-12-2026


- Keep the same `estudante` account usable for both demonstrations while requiring logout before switching login flows.
- Added an `Any time` option to book search so date filters can be optional.
- Added a secure administration page that blocks user creation for `estudante` while retaining the vulnerable admin access.
- Matched everything to the assignment prototype with vulnerable and secure apps side by side.
- Added the MFA challenge.

## [1.5.0] - 18-12-2026

- Added Makefile targets for stopping, resetting, seeding, logging, and testing.
- Documented the secure and vulnerable lifecycle commands, including database reset warnings.
- Updated `make secure` and `make vulnerable` to start in the background, wait for the frontend, and open the browser automatically.
- Changed `make both` to start one shared Compose stack and one comparison UI, with vulnerable and secure forms available together.
- Added the optional TOTP two-factor authentication challenge to the secure login.
- Added a seeded demo TOTP secret and backend verification tests.
- Renamed the home navigation buttons to Messages, Books, and Reviews.
- Arranged the vulnerable forms above the secure forms in the combined UI, matching the assignment prototype.
- Hidden initial book results until a search is submitted.

## [1.4.0] - 18-12-2026

- Made the vulnerable password input visible for demos and added the username to the application header.
- Tuned the conatiner startup.
- Resolved user seeding issue.
- UI adjustments.

## [1.3.0] - 18-12-2026

- Added automatic idempotent user and book seeding to Docker Compose backend startup.
- Updated CI and security workflows to test the self-contained Compose startup path.
- Updated the run instructions so a fresh stack is ready for login without manual seed commands.

## [1.2.0] - 15-12-2026

- Added individual student identification to the README.
- Other tweaks

## [1.1.0] - 11-12-2026

- Added backend unit tests for validation, parsing and configuration..
- Added two integration tests for each app variant, covering authentication, application flows, and security exercise behavior.
- Added pipeline jobs for unit tests, frontend builds, and Docker secure and vulnerable integration tests.

## [1.0.0] - 10-12-2026

- Implemented vulnerable exercises V-06 through V-12 with matching secure comparisons.
- Added book reviews for the secure and vulnerable application variants.
- Added exploit instructions for V-06 through V-12 and completed V-02 through V-05 evidence instructions.
- Added Semgrep static analysis and OWASP ZAP baseline scanning to GitHub Actions.

## [0.9.0] - 08-12-2026

- Added separate secure and vulnerable Docker Compose configs with independent project names and host ports, allowing both variants to run side by side.
- Added route isolation for the secure and vulnerable.
- Replaced the legacy documentation with the current stack and run instructions.
- Added Makefile alias shortcuts for starting and stopping.

## [0.8.0] - 08-12-2026

- Added the V-05 vulnerable message access.
- Added planned vulnerabilities V-06 and V-12 to the security backlog.


## [0.7.0] - 06-12-2026

- Added the exercise checklist with vulnerability progress tracking.
- Added the vulnerable login exercise with SQL injection authentication bypass.
- Added vulnerable messages exercise with cross-site scripting.
- Added the login type coercion using loose equality.
- Added the vulnerable book-search exercise with SQL injection.

## [0.6.0] - 24-11-2026

- Added book search filters. 
- Added autocomplete options for the book filters.
- Added breadcrumbs.
- Added GitHub Actions workflows for frontend and backend linting.
- Added the first vulnerable login exercise with SQL injection tracking and proof of concept.
- Added the second vulnerable exercise with stored XSS tracking and proof of concept.
- Added a login type-coercion bypass exercise using loose equality and a proof of concept.

## [0.6.0] - 23-11-2026

- Added message frontend and backend support.

## [0.5.0] - 22-11-2026

### Added

- MUI library
- Added Redux Toolkit for centralized frontend authentication state and transitions.
- Added protected message listing and submission using the authenticated session.

## [0.4.0 ] - 19-11-2026

### Added

- Added a login endpoint and seed script.
- Added a minimal Material UI login page with React Router navigation to `/home` after login.
- Added a PostgreSQL HTTP only session with session restoration and logout handling.

## [0.4.0 ] - 18-11-2026

### Added

- Separated the Node.js backend into application, configuration, database, error-handling, and validation modules.
(Not used to have all in a single repo anymore)

### Evidence retain

- PostgreSQL contains the tables `books`, `messages`, and `users`.
- The `users` table contains `username`, `password`, and `salt` columns.
- `username` is the primary key of `users`.
- The supplied screenshot records the `users` table before seeding, with zero rows.

## [0.3.0] - 18-11-2026

### Added

- Added the React frontend.
- Added the Node.js and Express backend.
- Added Docker Compose orchestration for PostgreSQL, backend, and frontend.

## [0.2.0] - 18-11-2026

### Removed

- Removed unused legacy code.
- Removed obsolete scripts and Compose files.
