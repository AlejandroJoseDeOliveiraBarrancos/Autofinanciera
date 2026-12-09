# PRD-003: Security & Privacy Requirements

## Status
Draft — **requires validation by Autofinanciera legal/compliance** (design in ADR-005 and ADR-008)

## Goal
Customers trust us with personal and financial information. The system must protect it and comply with Colombian
personal-data law (Ley 1581 de 2012 and its regulation) and the PQRS response rules (Ley 1755 de 2015; Ley 1480 de 2011
for consumer complaints). Autofinanciera is supervised by the Superintendencia de Sociedades; data protection is supervised by the SIC.

## Security requirements
- **S1** Staff sign in with the corporate identity provider and MFA.
- **S2** Customers sign in without passwords: cédula + one-time code to their registered contact.
- **S3** Sessions expire after inactivity (staff 30 min, customers 15 min) and on logout.
- **S4** Every API operation is authorised server-side by role and ownership (PRD-002).
- **S5** Brute-force protection: rate limits on login/OTP and radicación.
- **S6** All traffic over HTTPS; security headers on the web app.
- **S7** Dependencies and container images scanned in CI; high/critical vulnerabilities block release.
- **S8** Attachments: allowed types (PDF, JPG, PNG), max size, malware scanning.

## Privacy requirements
- **P1** Radicación shows the privacy notice and requires accepting the data-processing policy; acceptance is stored.
- **P2** Only data needed to handle the PQRS is collected.
- **P3** Cédula is masked in lists and never written to operational logs.
- **P4** Data subjects can request access, update, correction or deletion of their data; these requests are PQRS
  types with legal deadlines (consulta 10 / reclamo 15 business days — to confirm).
- **P5** Retention period defined by legal; after it, data is anonymised automatically.
- **P6** Production data is never used in development or test environments.
- **P7** Third-party processors (cloud, email/SMS) are under data-processing agreements.

## Regulatory deadlines to confirm with legal
| Type | Deadline used today | Basis (to validate) |
|---|---|---|
| Petición | 15 business days | Ley 1755/2015 art. 14 |
| Solicitud de información/documentos | 10 business days | Ley 1755/2015 art. 14 |
| Consulta | 30 business days | Ley 1755/2015 art. 14 |
| Queja / Reclamo | 15 business days | Ley 1480/2011 (consumer) |
| Consulta datos personales | — (to add) 10 business days | Ley 1581/2012 art. 14 |
| Reclamo datos personales | — (to add) 15 business days | Ley 1581/2012 art. 15 |

Holidays: deadlines must exclude Colombian public holidays (not yet implemented).

## Acceptance criteria
- Pen-test / ASVS L2 checklist passes before go-live.
- No personal data found in a sample of production logs.
- Legal sign-off on the policy text, deadlines and retention.
