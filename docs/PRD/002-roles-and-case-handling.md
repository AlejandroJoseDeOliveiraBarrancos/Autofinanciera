# PRD-002: Roles & Case Handling

## Status
Draft — next iteration (design in ADR-006)

## Problem
Today anyone logged in can see every PQRS and push it through the state machine. In operation, customers file and follow
their own PQRS while Autofinanciera staff triage, answer and close them within the legal deadline.

## Users / Roles
- **Cliente** – person with a crédito; files PQRS and follows their status.
- **Agente** – handles PQRS assigned to them; writes the response.
- **Supervisor** – distributes workload, closes PQRS, watches deadlines.
- **Administrador** – manages users, roles and the catalog (types, deadlines, holidays). Does not handle PQRS.
- **Auditor** – read-only access to PQRS, history, audit trail and reports.

## Requirements

### Cliente
- Files a PQRS for **their own** cédula and a crédito that belongs to them (validated against the credit system).
- Receives an **acuse de recibo** with the radicado and *vence* date (screen + email).
- Sees only their PQRS, its status, timeline and the final response; can add information while not Cerrada.

### Agente
- Works from a queue of PQRS **assigned** to them, sorted by *vence* (closest first), overdue highlighted.
- Moves Radicada → En gestión when starting work.
- Moves En gestión → Respondida **only with a response text** (and optional attachments); the response is sent to the customer.

### Supervisor
- Sees all PQRS; filters by agent, type, status, overdue, date range (current list view + agent filter).
- Assigns/reassigns PQRS (assignment is recorded in history).
- Closes Respondida → Cerrada.
- Dashboard: open by status, due in ≤ 3 business days, overdue, per-agent load.

### Administrador
- Manages staff users and roles (if not fully delegated to the corporate IdP).
- Maintains PQRS types, deadlines (business days) and the Colombian holiday calendar.

### Rules
- Permission matrix as defined in ADR-006; enforced by the API.
- Every assignment, transition and response is recorded in the PQRS history with the actor.
- No backward transitions (PRD-001). Reopening, if needed, creates a new PQRS linked to the original.

## Out of scope (for now)
Automatic assignment rules, SLA escalation chains, customer satisfaction survey.

## Acceptance criteria
- A customer cannot read or modify a PQRS of another cédula (API test returns 403/404).
- An agent cannot transition a PQRS not assigned to them.
- Respondida cannot be reached without a non-empty response.
- Tests cover the role × action matrix.
