# PRD-004: Audit, Logs & Reporting

## Status
Draft — next iteration (design in ADR-007)

## Goal
Be able to answer, for any PQRS: *who did what, when, and was it on time?* — for supervisors (operations),
auditors/regulators (evidence) and the tech team (troubleshooting).

## Requirements

### Audit trail
- **A1** Record logins (success/failure), radicación, assignment, each transition, responses, staff views of a PQRS,
  exports and configuration changes — with actor, role, timestamp (UTC), IP and before/after values.
- **A2** Audit records are immutable and retained per PRD-003 (P5).
- **A3** Auditors can search the audit trail by radicado, user and date range, and export it.

### Operational logs & monitoring
- **L1** Every request has a correlation id shown to the user on errors ("Código de soporte: …").
- **L2** Logs are centralised and searchable; no personal data in them.
- **L3** Alerts: error rate spike, service down, PQRS due in ≤ 1 business day still not Respondida.

### Reporting (Supervisor / Auditor)
- **R1** Counts by status, type, agent and period.
- **R2** SLA compliance: % answered within *vence*, average response time per type.
- **R3** Overdue list with age.
- **R4** Export to CSV/Excel (export is audited).

## Acceptance criteria
- Given a radicado, an auditor can reconstruct its full timeline including who viewed it.
- A support engineer can find the server logs of a user-reported error from its correlation id in < 2 minutes.
- SLA report matches a manual count on a sample month.
