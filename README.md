# Autofinanciera
Peticiones, Quejas, Reclamos y Sugerencias

## Structure
- `client/` – Angular SPA (login + radicar/listar PQRS)
- `service/` – .NET 8 API (`Autofinanciera.Service`) + tests (`Autofinanciera.Service.Tests`)
- `infrastructure/` – docker compose
- `docs/` – ADRs and PRD
- `Makefile` – `make dev` (hot reload), `make up` (production-like), `make down`, `make test` (`make help` for all)

## Domain (`service/Autofinanciera.Service/Domain`)
A PQRS has: Radicado, Tipo, Radicada (timestamp), Descripción, Cédula, Crédito, Status, Vence.

- **State machine**: Radicada → EnGestion → Respondida → Cerrada. No skipping, no going back; every transition is stored in history.
- **Vence**: precalculated from Tipo in business days (Mon–Fri, holidays not yet considered):
  Petición, Queja, Reclamo, Sugerencia, Denuncia, Felicitación = 15 · Solicitud de información = 10 · Consulta = 30.
- **Validation**: Cédula 6–10 digits · Crédito 4–20 alphanumeric/hyphen · Descripción 20–2000 chars.
  Enforced in three places: the Angular forms, DTO DataAnnotations (400), and the domain (422). Invalid transitions return 409.
