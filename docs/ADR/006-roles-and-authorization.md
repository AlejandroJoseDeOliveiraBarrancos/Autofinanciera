# ADR-006: Roles & Authorization Model

## Status
Proposed — next step (requirements in PRD-002)

## Context
The prototype has a single user and a "next state" button anyone can press. Real operation needs separation
between the customer who files a PQRS and the staff who handle it, plus supervision and audit.

## Decision
**RBAC with permission-based policies**, plus **resource-level rules**. Roles come from the IdP (staff) or are implicit
(customer). Code checks *permissions*, never role names, so roles can be re-shaped without code changes.

| Permission | Cliente | Agente | Supervisor | Administrador | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|
| `pqrs:create` (own cédula) | ✔ | ✔ (on behalf) | ✔ | | |
| `pqrs:read:own` | ✔ | | | | |
| `pqrs:read:assigned` | | ✔ | | | |
| `pqrs:read:all` | | | ✔ | | ✔ |
| `pqrs:assign` | | | ✔ | | |
| `pqrs:transition` (Radicada→EnGestion→Respondida) | | ✔ (assigned) | ✔ | | |
| `pqrs:close` (Respondida→Cerrada) | | | ✔ | | |
| `catalog:manage` (types, deadlines, holidays) | | | | ✔ | |
| `users:manage` | | | | ✔ | |
| `reports:read` | | | ✔ | | ✔ |
| `audit:read` | | | | | ✔ |

Rules:
- **Separation of duties:** an administrator cannot handle PQRS; an auditor is read-only.
- **Ownership:** customer queries are always filtered by the cédula in the session, never by a client-supplied filter.
- **Responding requires a response text** (PRD-002); closing requires the PQRS to be Respondida.
- Every authorization decision that changes data is recorded in the audit trail (ADR-007).

## Consequences
- The list endpoint must apply a scope (`own` / `assigned` / `all`) derived from the caller before applying user filters.
- The UI hides actions the user can't perform, but the API remains the enforcement point.

## Next steps
- [ ] Add `AssignedTo` to `Pqrs`; `Asignar` use case.
- [ ] Policies + resource handlers in ASP.NET; tests per role × endpoint (matrix-driven, like the state machine tests).
- [ ] Separate customer portal routes from staff back-office routes in the client.
