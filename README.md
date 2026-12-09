# Autofinanciera
Peticiones, Quejas, Reclamos y Sugerencias (PQRS)

[![CI/CD](https://github.com/AlejandroJoseDeOliveiraBarrancos/Autofinanciera/actions/workflows/ci.yml/badge.svg)](https://github.com/AlejandroJoseDeOliveiraBarrancos/Autofinanciera/actions/workflows/ci.yml)

## Quick start
Requirements: Docker (with Compose v2.24+) and `make`. No local .NET or Node needed.

```bash
make dev        # start everything with hot reload
```
Open http://localhost:4200 and log in with any number (the prototype always signs in a test user).
The API is on http://localhost:8080 (Swagger at `/swagger`). In dev, 500 sample PQRS are generated.

## Structure
| Folder | What |
|---|---|
| `client/` | Angular SPA – login, dashboard (Inicio), list/filter, radicar, detail. Served by nginx in production, `ng serve` in dev |
| `service/` | .NET 8 API (`Autofinanciera.Service`) + xUnit tests (`Autofinanciera.Service.Tests`) |
| `infrastructure/` | `docker-compose.yml` (production-like) and `docker-compose.dev.yml` (hot-reload override) |
| `docs/` | PRDs and ADRs – start at [docs/README.md](docs/README.md) |
| `.github/workflows/` | CI/CD pipeline |
| `Makefile` | Entry point for every task, locally and in CI |

## Make commands
Run `make help` to list them.

### Day-to-day development
| Command | What it does | When to use it |
|---|---|---|
| `make dev` | Builds the **dev** images and starts client + service with `docker compose watch`. Saving a file in `client/` or `service/` syncs it into the container: `ng serve` live-reloads the browser and `dotnet watch` hot-reloads the API (restarting it if the change can't be hot-applied). Changing `package.json`, `package-lock.json` or a `.csproj` rebuilds that image. Runs in the foreground; **Ctrl+C** stops it. | Normal development |
| `make dev-down` | Stops and removes the dev containers. | When you're done, or if something gets stuck |
| `make client-dev` | Runs `ng serve` directly on your machine (needs Node), proxying `/api` to `localhost:8080`. | If you prefer running Angular outside Docker (start the API with `make up` or `make dev`) |

Data is in memory: every service restart starts from a clean database (plus the sample PQRS in dev).
If a container gets recreated and seems to run old code, run `make dev` again – it rebuilds the images from your current files.

### Production-like stack
| Command | What it does |
|---|---|
| `make up` | Builds the **production** images (API published in Release; Angular built and served by nginx, which proxies `/api` to the service) and starts them in the background. Client on :4200, API on :8080. |
| `make down` | Stops the stack. |
| `make restart` | `down` + `up`. |
| `make build` | Builds the production images without starting them. |
| `make ps` | Shows the running containers. |
| `make logs` | Follows the logs of all containers (Ctrl+C to exit). |
| `make logs-once` | Prints the last 200 log lines and exits (used by CI when a job fails). |
| `make clean` | Stops the stack and deletes its locally-built images and volumes. |

### Quality checks
| Command | What it does |
|---|---|
| `make test` | Builds the `test` stage of `service/Dockerfile`, which restores and runs all xUnit tests (state machine, domain rules, API validation, list filters). Fails if any test fails. |
| `make client-build` | Builds the Angular production bundle inside Docker; fails on any TypeScript/template error. |
| `make ci` | `test` + `client-build` + `build` – the same checks CI runs. Run it before pushing. |

## CI/CD
Pipeline: [.github/workflows/ci.yml](.github/workflows/ci.yml) – runs on every pull request and every push to `main`.

```
 service (make test) ─┐
                      ├─► compose (make up + smoke test) ─► publish (main only)
 client (make client-build) ─┘
```

1. **service** – runs the .NET test suite.
2. **client** – production build of the Angular app.
3. **compose** – starts the production-like stack and checks, through nginx, that `/api/health`, login and the SPA respond. Prints logs if it fails.
4. **publish** (only on `main`) – pushes `ghcr.io/<owner>/autofinanciera-service` and `autofinanciera-client` to GitHub Container Registry, tagged with the commit SHA and `latest`.

Every job calls a `make` target, so a red CI job can be reproduced locally with the same command.
Deployment to environments is not automated yet – see [ADR-009](docs/ADR/009-cicd-and-environments.md).

## Domain (`service/Autofinanciera.Service/Domain`)
A PQRS has: Radicado, Tipo, Radicada (timestamp), Descripción, Cédula, Crédito, Status, Vence.

- **State machine**: Radicada → EnGestion → Respondida → Cerrada. No skipping, no going back; every transition is stored in history.
- **Vence**: precalculated from Tipo in business days (Mon–Fri, holidays not yet considered):
  Petición, Queja, Reclamo, Sugerencia, Denuncia, Felicitación = 15 · Solicitud de información = 10 · Consulta = 30.
- **Validation**: Cédula 6–10 digits · Crédito 4–20 alphanumeric/hyphen · Descripción 20–2000 chars.
  Enforced in three places: the Angular forms, DTO DataAnnotations (400), and the domain (422). Invalid transitions return 409.

## API
| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Stub login (any number → test user) |
| GET | `/api/pqrs/types` | Type catalog with deadlines |
| GET | `/api/pqrs/stats` | Dashboard aggregates for a cédula (`cedula, desde`): totals, by state/type/month, next to expire |
| GET | `/api/pqrs` | Filtered, sorted, paginated list (`radicado, cedula, credito, tipo, status, vencidas, desde, hasta, sort, dir, page, pageSize`) |
| POST | `/api/pqrs` | Radicar a PQRS |
| GET | `/api/pqrs/{radicado}` | Detail |
| POST | `/api/pqrs/{radicado}/transitions` | Move to the next state |
| GET | `/api/pqrs/{radicado}/history` | Timeline |
| GET | `/api/health` | Health check |

## Status & next steps
This is a working prototype: **authentication is a stub, data is in memory, and anyone can change any PQRS state.**
The plan to make it production-ready (security, code architecture, modules, roles, logging/audit, privacy, deployment)
is in [docs/README.md](docs/README.md#suggested-roadmap).
