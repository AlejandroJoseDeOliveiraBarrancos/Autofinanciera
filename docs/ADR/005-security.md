# ADR-005: Security (Authentication & Application Security)

## Status
Proposed — next step

## Context
Current state (intentional for the prototype, **not production-safe**):
- `POST /api/auth/login` accepts any number and returns the same test user with a fake token; no endpoint checks it.
- CORS allows any origin; no rate limiting; no security headers; Swagger exposed whenever environment is Development.
- The session is a JSON object in `sessionStorage`, readable by any script on the page.
- Any caller can change any PQRS state.

## Decision
1. **Staff (agentes, supervisores, admins): OIDC** with Authorization Code + PKCE against a corporate IdP
   (Microsoft Entra ID if Autofinanciera uses M365; Keycloak otherwise). MFA enforced at the IdP.
2. **Customers: passwordless** — cédula + one-time code sent to the email/phone registered for that cédula in the
   credit system (Clientes/Creditos modules). No passwords stored by us.
3. **BFF pattern for the SPA:** the service issues an `HttpOnly; Secure; SameSite=Strict` session cookie; no tokens in
   JS-accessible storage. Anti-forgery token on state-changing requests.
4. **Authorization in the API, never only in the UI:** policy-based (`[Authorize(Policy = "pqrs:transition")]`) plus
   resource checks (a customer only sees PQRS with their cédula). See ADR-006.
5. **Hardening:** CORS restricted to the client origin; ASP.NET rate limiter on login/OTP and radicación;
   security headers in nginx (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, frame-ancestors 'none');
   Swagger disabled outside dev; request size limits; attachment type/size validation + antivirus scan.
6. **Secrets** only via environment/secret store (GitHub Environments secrets, then a vault); never in the repo.
7. **Supply chain in CI (ADR-009):** Dependabot (NuGet, npm, Docker, Actions), CodeQL, `npm audit`/`dotnet list package --vulnerable`,
   Trivy image scan; build fails on high/critical findings.
8. Baseline: **OWASP ASVS level 2** as the verification checklist.

## Consequences
- Positive: no credentials stored for customers; tokens not exposed to XSS; defence in depth.
- Negative: dependency on IdP and an SMS/email provider for OTP; BFF adds cookie/CSRF handling.

## Next steps
- [ ] Restrict CORS + add security headers + rate limiter (small, do now).
- [ ] Choose IdP; implement OIDC for staff; replace stub login.
- [ ] OTP flow for customers once Clientes/Creditos data is available.
- [ ] Add CodeQL, Dependabot and Trivy to the pipeline.
