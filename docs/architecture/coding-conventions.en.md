# Coding conventions

> English translation of [coding-conventions.es.md](coding-conventions.es.md). The Spanish version is the source of truth.

**Type:** Technical guide · **Date:** 2026-12-06

Coding rules for the whole workspace (backend, mobile, admin-web, verify-web). Rules that can be automated live in `eslint.config.js` and fail `pnpm lint` (and continuous integration once it exists, [ADR-017](../adr/ADR-017-workspace-tooling-baseline.en.md)); the rest are checked in code review. Code, comments and commits are written in English.

## 1. Descriptive names

A name must say **what** the value is, not its type or position. It must read without looking at the declaration.

| Rule | Bad | Good |
| --- | --- | --- |
| At least 3 characters. Exceptions: `id` and `_` (ignored value). | `a`, `b`, `x`, `z`, `t`, `e` | `previous`, `candidate`, `collaborator` |
| No numeric suffixes to tell variables apart. | `var1`, `user2`, `value3` | `currentUser`, `previousUser` |
| No generic names or cryptic abbreviations: `tmp`, `temp`, `val`, `obj`, `arr`, `str`, `num`, `res`, `ret`, `cb`, `fn`, `idx`, `data`, `item`, `info`, `foo`, `bar`, `baz`. | `items.map((item) => ...)` | `badges.map((badge) => ...)` |
| Booleans with a question prefix (`is`, `has`, `can`, `should`). | `active`, `expired` | `isActive`, `hasExpired` |
| Functions are verbs; classes and types are nouns. | `collaborator()`, `Validate` | `findCollaborator()`, `CollaboratorValidator` |
| Module constants in `UPPER_SNAKE_CASE` only when truly constant and exported (`UNIT_OF_WORK`); otherwise `camelCase`. | `m`, `ttl` | `ROTATION_INTERVAL_SECONDS`, `rotationIntervalSeconds` |
| No abbreviations except domain or standard ones (`id`, `url`, `http`, `ttl`, `hmac`, `uuid`). | `cfg`, `usr`, `ctx` | `config`, `user`, `context` |

### 1.1 Callback and anonymous function parameters

Same rules. The parameter name describes the element, not the operation.

```ts
// Bad
tokens.filter((t) => t.exp > now).map((t) => t.id);
const caseInsensitive = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Good
tokens.filter((token) => token.expiresAt > now).map((token) => token.id);
const caseInsensitive = (previous: string, candidate: string) =>
  previous.toLowerCase() === candidate.toLowerCase();
```

With a single parameter and a one-expression body the name is still required: no `it`, `x` or `_` for values that are used. `_` is reserved for **unused** parameters or variables (e.g. `_codePoint` in a counting `for...of`). An unused parameter is written `_name`.

### 1.2 Generic type parameters

`T` prefix followed by a descriptive PascalCase name. Never bare `T`, `U`, `K`, `V`.

```ts
// Bad
ifChanged<T>(current: T, next: T, equals: (a: T, b: T) => boolean): this

// Good
ifChanged<TValue>(
  current: TValue,
  next: TValue,
  rules: (set: this) => unknown,
  equals: (previous: TValue, candidate: TValue) => boolean = sameValue,
): this
```

Examples: `TValue`, `TResult`, `TConfig`, `TComparable`, `TDomain`, `TRecord` (as in `PersistenceMapper<TDomain, TRecord>`).

### 1.3 Accepted exceptions

- Identifiers that reproduce an external notation with a proper name (`IComparable<T>` in a comment quoting the original SDK).
- Object property keys imposed by an external format (`id`, headers, third-party JSON, database columns). The length rule does not apply to properties, but **does** apply to variables and parameters.
- Generated code.

Any other exception is justified with an `eslint-disable-next-line <rule> -- <reason>` comment; without a reason it is not accepted.

## 2. Automatic enforcement

The rules live in `eslint.config.js` (`pnpm lint`):

| ESLint rule | What it enforces |
| --- | --- |
| `id-length` (`min: 3`, exceptions `id`, `_`; properties out of scope) | Minimum length for variables, parameters and functions. |
| `id-denylist` | Generic names from §1. |
| `id-match` | No numeric suffix (`var1`). |
| `@typescript-eslint/naming-convention` (`typeParameter`) | Generics `T` + descriptive PascalCase (§1.2). |

What ESLint cannot detect (boolean naming, verbs, misleading names) is checked in code review against this guide.

## 3. Extending this guide

Add a section here and, if automatable, the rule in `eslint.config.js` in the same change. While no code depends on a rule, edit it in place; this guide keeps no amendment history. Update `coding-conventions.es.md` too.
