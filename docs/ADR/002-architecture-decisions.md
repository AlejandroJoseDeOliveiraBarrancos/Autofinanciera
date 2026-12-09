# ADR-002: Architecture Decisions

## Status
Accepted

## Context
Documenting the key architectural decisions for the Autofinanciera application.

## Decisions

### 1. .NET Solution Structure
- **Decision**: Start with a basic .NET solution containing 1 codebase project and 1 test project
- **Rationale**: Enables faster iteration and simpler maintenance during early development
- **Implications**: Single deployable unit, easier CI/CD, reduced complexity

### 2. Frontend Architecture
- **Decision**: Angular SPA (Single Page Application), basic structure, not overly modular
- **Rationale**: Easy to change and iterate quickly; avoids over-engineering early on
- **Implications**: Simpler routing, state management, and build process

### 3. Containerization & Build
- **Decision**: Use Docker containers with Makefile for orchestration
- **Rationale**: Consistent environments across dev/staging/prod; Makefile provides simple command abstraction
- **Implications**: Requires Docker knowledge; Makefile targets for common operations

### 4. Testing Strategy
- **Decision**: State machine focused tests
- **Rationale**: Domain involves clear state transitions (radicada → en gestión → respondida → cerrada); state machine testing validates business logic thoroughly
- **Implications**: Tests model valid/invalid transitions; high confidence in state-dependent behavior

### 5. Data Access
- **Decision**: Entity Framework Core (EF Core) as ORM
- **Rationale**: Standard .NET ORM with good performance, LINQ support, and migration tooling
- **Implications**: Code-first migrations; DbContext per request/scope; change tracking

## Consequences
- Positive: Fast iteration, clear testing strategy, standard tooling
- Negative: Monolithic deployment initially; may need to split later as complexity grows