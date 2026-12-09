# ADR-008: Privacy & Personal Data Protection

## Status
Proposed — next step (requirements in PRD-003; **to be validated by Autofinanciera's legal/compliance team**)

## Context
PQRS contain personal data: cédula, crédito, free-text descriptions that may include financial or sensitive details,
and later contact data and attachments. In Colombia this is governed by **Ley 1581 de 2012** (habeas data) and its
regulation (Decreto 1377 de 2013, compiled in Decreto 1074 de 2015), supervised by the **Superintendencia de Industria
y Comercio (SIC)**. Autofinanciera, as *responsable del tratamiento*, must have authorisation, a stated purpose,
and honour the data subject's rights.

## Decision
1. **Authorisation & notice:** radicación form shows the *aviso de privacidad* and requires explicit acceptance of the
   *política de tratamiento de datos*; the acceptance (version, timestamp, cédula) is stored as a consent record.
2. **Purpose limitation & minimisation:** collect only what is needed to handle the PQRS. No date of birth, no
   addresses unless the response channel requires it.
3. **Masking by default:** list views show cédula masked (`******7890`); full value only in the detail view for
   authorised roles; never in logs (ADR-007) or URLs where avoidable (cédula filter moves to POST/body for staff search).
4. **Encryption:** TLS everywhere (HSTS); database and backups encrypted at rest; attachments in encrypted object storage.
   Consider column encryption for `Descripcion` if it routinely holds sensitive data.
5. **Data-subject rights:** consultas (10 business days) and reclamos (15 business days) about personal data under
   Ley 1581 arts. 14–15 are supported as PQRS types with their own deadlines; export of a subject's data on request.
6. **Retention:** PQRS and audit records retained for the period legal determines (commercial records are typically
   kept 10 years); after that, anonymise rather than delete aggregates used in reports. A scheduled job enforces it.
7. **Environments:** production data never copied to dev/test; seed data is synthetic (as `DevDataSeeder` does today).
8. **Processors:** any cloud/SMS/email provider is a *encargado* and needs a data-processing agreement; prefer
   data residency the legal team approves.
9. **Incidents:** security incidents involving personal data are reported to the SIC per its procedure; the runbook
   lives with the security docs.

## Consequences
- Privacy is designed in (consent record, masking, retention job) rather than retro-fitted.
- Legal must confirm deadlines, retention periods and the policy text before go-live.

## Next steps
- [ ] Get the official *política de tratamiento* URL and *aviso de privacidad* text from Autofinanciera.
- [ ] Consent checkbox + `ConsentRecord` in radicación; cédula masking in list.
- [ ] Add data-rights PQRS types (consulta/reclamo de datos personales).
- [ ] Define retention with legal; implement anonymisation job.
