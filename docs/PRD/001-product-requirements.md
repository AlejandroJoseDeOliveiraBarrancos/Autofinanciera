# PRD-001: Product Requirements Document

## Product Overview
Autofinanciera case management system for handling user requests/cases with defined workflow states.

## Core Requirements

### User Identification
- **Unique Identifier**: ID Nacional (national ID) as the sole unique input identifier for users
- **Rationale**: Standard Colombian identification; ensures uniqueness and traceability

### Case/Request Workflow (State Machine)
**States** (in order):
1. **Radicada** (Submitted) - Initial state when case is created
2. **En Gestión** (In Progress) - Case is being processed
3. **Respondida** (Responded) - Response has been provided
4. **Cerrada** (Closed) - Case is finalized

**Transition Rules**:
- Valid transitions: Radicada → En Gestión → Respondida → Cerrada
- Invalid transitions are rejected (enforced by state machine)
- No backward transitions allowed
- No skipping states allowed

### Audit & History
- **Requirement**: All changes to case state and data are stored in history
- **Scope**: State transitions, field updates, user actions, timestamps
- **Purpose**: Full traceability, compliance, debugging

### Timeline/SLA (Plazos)
- **Status**: Undefined and standard for now
- **Future**: Configurable SLA per case type/priority to be defined later

## UI/UX Requirements

### Color Palette
- **Decision**: Use Autofinanciera corporate color palette
- **Application**: All frontend components, theming, status indicators

## Non-Functional Requirements

### Performance
- Fast iteration cycles (architecture supports this)
- Responsive SPA experience

### Maintainability
- Clean architecture boundaries
- State machine tests prevent regression
- EF Core migrations for schema evolution

### Deployment
- Docker-based deployment
- Makefile for common operations (build, test, run, deploy)

## Future Considerations
- SLA/plazo configuration
- Multi-tenancy
- Advanced reporting/analytics
- Notification system
- API for external integrations