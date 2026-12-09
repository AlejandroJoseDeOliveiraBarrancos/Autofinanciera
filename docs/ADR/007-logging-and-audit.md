# ADR-007: Logging, Observability & Audit Trail

## Status
Proposed — next step (requirements in PRD-004)

## Context
Today: default ASP.NET console logs, no correlation between client and server, `PqrsHistory` records state changes only
(not field edits, not reads, not logins). Logs could contain personal data (cédula, descriptions) — see ADR-008.

## Decision
Two separate streams with different rules:

**1. Application logs (operational, short retention)**
- **Serilog** with JSON output to stdout; containers ship logs to a central store (Grafana Loki or Elastic; Seq locally).
- **OpenTelemetry** for traces and metrics (request latency, error rate, PQRS created/transitioned, overdue count).
- A **correlation id** (W3C `traceparent`) propagated from the client through nginx to the API and included in every log
  line and in ProblemDetails responses (`traceId`), so a user-reported error can be found.
- **No personal data in logs:** cédula masked (`******7890`), descriptions never logged, request bodies not logged.
  Enforced by a Serilog destructuring policy + a test.
- Levels: `Information` for business events, `Warning` for rejected rules (422/409), `Error` for unhandled.
- Retention: 30–90 days.

**2. Audit trail (legal evidence, long retention)**
- Append-only `AuditEntry` table (Auditoria module): who (user id + role), what (action, entity, before/after for
  changed fields), when (UTC), where (IP, user agent), correlation id.
- Covers: logins/failed logins, radicación, assignment, every transition, responses, reads of a PQRS by staff,
  exports, permission/catalog changes.
- Never updated or deleted by the application; DB permissions enforce insert-only. Retention per ADR-008.
- `PqrsHistory` remains the customer-visible timeline; `AuditEntry` is the internal evidence.

**Health:** `/health/live` and `/health/ready` (DB reachable) for orchestrators; alerts on error rate and on PQRS
approaching their *vence* date (feeds Notificaciones).

## Consequences
- Incidents are traceable end-to-end without exposing personal data in operational tooling.
- Extra storage for audit entries; reads by staff must be recorded, which adds a write per detail view.

## Next steps
- [ ] Serilog + JSON + correlation id middleware; masking policy and test.
- [ ] OpenTelemetry exporter; add Loki/Grafana (or Seq) to the dev compose.
- [ ] AuditEntry table + domain-event handlers writing to it.
