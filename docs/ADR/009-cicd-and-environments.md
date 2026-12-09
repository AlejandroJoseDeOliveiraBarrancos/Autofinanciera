# ADR-009: CI/CD & Environments

## Status
Accepted (CI + image publishing) · Proposed (deployment)

## Context
ADR-001 chose Docker + Makefile. We want the pipeline to run exactly what developers run locally.

## Decision
- **GitHub Actions** (`.github/workflows/ci.yml`), triggered on PRs and pushes to `main`:
  1. `service` – `make test` (builds the `test` stage of `service/Dockerfile`, runs xUnit).
  2. `client` – `make client-build` (production Angular build inside Docker).
  3. `compose` – `make up` + smoke test through nginx (`/api/health`, login, SPA shell), then `make down`.
  4. `publish` (main only) – builds and pushes `ghcr.io/<owner>/autofinanciera-service|client` tagged with the short SHA and `latest`.
- **Makefile parity:** CI calls Make targets, so any CI failure is reproducible with the same command locally (`make ci`).
- **Environments (next):** `dev` (auto-deploy from main), `staging` (same image, manual promotion), `prod`
  (manual approval via GitHub Environments). Images are promoted by SHA, never rebuilt.
- **Migrations:** run as a separate one-off job before rolling out the new service version (ADR-003).

## Next steps
- [ ] Choose hosting (e.g. a VM with compose, Azure Container Apps, or Kubernetes) and add a `deploy` job.
- [ ] Add CodeQL, Dependabot and Trivy (ADR-005).
- [ ] Branch protection on `main`: required checks = `service`, `client`, `compose`.
