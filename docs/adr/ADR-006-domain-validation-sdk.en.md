# ADR-006: Domain validation SDK (port of finance-app's `ValidationSet`)

> English translation of [ADR-006-domain-validation-sdk.es.md](ADR-006-domain-validation-sdk.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-05 · **Related:** RNF-SEG-03, RNF-ARC-01, [reference-projects](../architecture/reference-projects.en.md) #1–2

## Context

- In finance-app, `ValidationSet` accumulates every error of an operation with fluent rules and throws a single `ValidationSetException`, which the edge translates to `400`. Limits live as model constants and application validation (FluentValidation) reuses them.
- In tareas-webapi, the domain throws a generic `Error` on the first failure and, with no global filter, the API answers `500`; DTO limits are written by hand.
- gafete-system requires rejecting empty or whitespace-only strings, enforcing limits and never answering `500` for validation errors (RNF-SEG-03).

## Decision

1. Create a dependency-free TypeScript `ValidationSet` in `packages/domain/src/sdk/validation/` ([ADR-009](ADR-009-backend-architecture.en.md)):
   - The full rule catalogue of finance-app, already proven there, is ported with its tests: presence (`notNull`, `notEmpty`, `notBlank`), ranges with inclusive bounds where the name says so (`greaterThan`, `greaterOrEqualTo`, `lessThan`, `lessOrEqualTo`, `between`, `lengthBetween`), sets (`oneOf`, which replaces the enum checks), custom conditions (`check`, `addError`) and composition (`ifChanged`). `matches`, which finance-app did not have, is added. The mapping table lives in the class documentation.
   - TypeScript-specific differences: non-presence rules skip `null`/`undefined` (a missing field reports a single error); `NaN` and invalid dates fail the range rules; length is counted in Unicode code points; `ifChanged` compares dates by instant. `AddIsNotDefaultValidation` has no equivalent, because TypeScript has no `default(T)`.
   - The set-level message becomes an operation error **code** (e.g. `COLLABORATOR_INVALID_FOR_CREATE`).
   - Each error is `{ field, code, params }`; messages are **not** formatted in the domain. The error filter (ADR-008) translates them.
   - `throwIfInvalid()` throws `DomainValidationError` with that code and every accumulated error.
2. Limits are constants exported by the domain (e.g. `CollaboratorLimits.NAME_MAX_LENGTH`). `@core/application` re-exports them and the transport DTOs in `apps/*/src/http` import them from there in their class-validator decorators ([ADR-009](ADR-009-backend-architecture.en.md) §5): a single source.
3. Two-level validation, as in finance-app: class-validator at the edge (shape, types, lengths; `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`) and `ValidationSet` in the domain (invariants and rules only the domain knows).
4. Instead of *RuleSets*, one DTO per use case, derived with `PickType` / `PartialType` when they share fields.

```ts
// Sketch: domain usage
static create(props: NewCollaboratorProps, clock: Clock): Collaborator {
  const name = props.name?.trim() ?? '';
  new ValidationSet()
    .notBlank('name', name)
    .lengthBetween('name', name, 1, Collaborator.NAME_MAX_LENGTH)
    .oneOf('status', props.status, COLLABORATOR_STATUSES)
    .throwIfInvalid();
  return new Collaborator(/* ... */);
}
```

## Consequences

- The client gets every error at once, with stable codes the mobile app can translate.
- Part of the validation is intentionally duplicated (edge and domain); shared constants keep them from drifting.
- A small in-house component is kept instead of adopting a library (zod, joi) inside the domain; if it grows too much, revisit this decision.
