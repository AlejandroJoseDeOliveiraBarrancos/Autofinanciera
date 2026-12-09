# ADR-003: Code Architecture

## Status
Proposed — next step

## Context
Today the service is one project (`Autofinanciera.Service`) with folders `Domain/`, `Data/`, `Dtos/`, `Controllers/`,
an EF Core **in-memory** database, and the Angular client is a flat folder of standalone components (ADR-001/002).
This was right for iterating fast, but it has known limits:
- Data is lost on every restart; indexes declared in `AppDbContext` have no effect.
- Controllers orchestrate use cases directly (load → domain call → save), so cross-cutting rules
  (authorization, auditing, notifications) would end up duplicated per endpoint.
- Nothing stops `Controllers/` from reaching into domain internals or `Data/` from leaking into the API contract.

## Decision
1. **Modular monolith, one deployable.** Keep a single service; split code by business module (ADR-004), not by technical layer.
2. **Layering inside each module** (folders first, projects only if boundaries get violated):
   - `Domain` – entities, value objects, state machine, domain exceptions. No EF/ASP.NET references.
   - `Application` – one handler per use case (`RadicarPqrs`, `TransicionarPqrs`, `ListarPqrs`…), transactions,
     authorization checks, raising domain events.
   - `Infrastructure` – EF Core mappings, repositories/queries, external adapters (email, core-credit system).
   - `Api` – controllers/DTOs only: validation + mapping + calling handlers.
3. **Persistence: PostgreSQL + EF Core migrations** replacing the in-memory provider. `EnsureCreated` is replaced by
   `dotnet ef migrations` applied by a dedicated step in CD (ADR-009), never on app start in production.
4. **Reads vs writes:** writes go through aggregates (`Pqrs.TransitionTo`); list/search queries project straight to DTOs
   with `AsNoTracking` (already done in `PqrsController.List`).
5. **Domain events** (`PqrsRadicada`, `PqrsTransicionada`) dispatched after `SaveChanges` to drive history, notifications
   and audit without coupling the aggregate to those concerns.
6. **Architecture tests** (NetArchTest) in the test project enforce: Domain depends on nothing; Api does not reference Infrastructure types.
7. **Client:** feature folders (`pqrs/`, `auth/`, `admin/`) with lazy routes, a `core/` folder for interceptors/guards,
   signals-based stores per feature, and API types generated from the service's OpenAPI document to stop drift.

## Consequences
- Positive: one deploy, cheap refactors, clear seams if a module ever needs to be extracted.
- Negative: requires discipline (enforced by architecture tests); PostgreSQL adds a container to compose and CI.

## Next steps
- [ ] Add `postgres` service to `infrastructure/docker-compose.yml`; switch provider; first migration.
- [ ] Introduce `Application/` handlers for the four PQRS use cases; slim the controllers.
- [ ] Add NetArchTest rules; generate client API types from Swagger.
