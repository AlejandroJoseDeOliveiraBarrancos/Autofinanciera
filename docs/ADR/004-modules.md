# ADR-004: Business Modules

## Status
Proposed — next step

## Context
PRD-001 covers the PQRS lifecycle. Upcoming requirements (PRD-002/003/004) add roles, notifications, attachments,
SLA calendars, reporting and auditing. We need to decide how this functionality is grouped so the codebase scales.

## Decision
Organise the service (and the client's feature folders) into these modules. Each owns its tables and exposes
an application-level API to the others; no module queries another module's tables directly.

| Module | Responsibility | Status |
|---|---|---|
| **Pqrs** | Radicación, state machine, history, assignment, response | Exists (core) |
| **Catalogo** | PQRS types, deadlines, holidays calendar (SLA), response templates | Partially (types, Mon–Fri only) |
| **Identidad** | Login, users, roles, permissions (ADR-005/006) | Stub (always test user) |
| **Clientes** | Customer data (cédula, contact), link to créditos, consent records (ADR-008) | Not started |
| **Creditos** | Read-only adapter to the core credit system to validate the crédito belongs to the cédula | Not started |
| **Adjuntos** | Upload/scan/store attachments on a PQRS (object storage, size/type limits) | Not started |
| **Notificaciones** | Acuse de recibo with radicado, state-change and due-date alerts (email/SMS) | Not started |
| **Auditoria** | Append-only audit trail of who did what (ADR-007) | Partial (`PqrsHistory`) |
| **Reportes** | Volumes, SLA compliance, overdue, by type/agent; exports for the supervisor | Not started |

## Consequences
- Each module can be built and tested independently; the boundaries map 1:1 to roadmap items.
- Cross-module workflows (e.g. radicar → notificar) go through domain events, not direct calls.

## Next steps (suggested order)
1. Identidad (real login + roles) – blocks everything multi-user.
2. Pqrs: assignment + response text; Catalogo: Colombian holidays.
3. Notificaciones (acuse de recibo is expected by customers on radicación).
4. Clientes + Creditos validation; Adjuntos.
5. Reportes, Auditoria UI.
