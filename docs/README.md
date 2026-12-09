# Documentation

## Product (PRD)
| # | Document | Status |
|---|---|---|
| 001 | [Product requirements](PRD/001-product-requirements.md) | Accepted |
| 002 | [Roles & case handling](PRD/002-roles-and-case-handling.md) | Draft |
| 003 | [Security & privacy requirements](PRD/003-security-and-privacy.md) | Draft – legal validation |
| 004 | [Audit, logs & reporting](PRD/004-audit-logs-and-reporting.md) | Draft |

## Architecture decisions (ADR)
| # | Decision | Status |
|---|---|---|
| 001 | [Initial architecture](ADR/001-initial-architecture.md) | Accepted |
| 002 | [Architecture decisions](ADR/002-architecture-decisions.md) | Accepted |
| 003 | [Code architecture](ADR/003-code-architecture.md) | Proposed |
| 004 | [Business modules](ADR/004-modules.md) | Proposed |
| 005 | [Security](ADR/005-security.md) | Proposed |
| 006 | [Roles & authorization](ADR/006-roles-and-authorization.md) | Proposed |
| 007 | [Logging, observability & audit](ADR/007-logging-and-audit.md) | Proposed |
| 008 | [Privacy & data protection](ADR/008-privacy-and-data-protection.md) | Proposed |
| 009 | [CI/CD & environments](ADR/009-cicd-and-environments.md) | Accepted (CI) / Proposed (deploy) |

## Suggested roadmap
1. **Hardening quick wins** – restrict CORS, security headers, rate limiting (ADR-005).
2. **Persistence** – PostgreSQL + migrations (ADR-003).
3. **Identity & roles** – OIDC for staff, OTP for customers, permission matrix (ADR-005/006, PRD-002).
4. **Case handling** – assignment, response text, holidays calendar (PRD-002, ADR-004).
5. **Privacy** – consent record, masking, data-rights PQRS types (ADR-008, PRD-003).
6. **Observability & audit** – Serilog, correlation id, AuditEntry (ADR-007, PRD-004).
7. **Notifications, attachments, reporting** (ADR-004).
8. **Deployment** – environments and deploy job (ADR-009).
