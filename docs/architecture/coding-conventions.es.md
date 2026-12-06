# Convenciones de código

> Versión en inglés: [coding-conventions.en.md](coding-conventions.en.md)

**Tipo:** Guía técnica · **Fecha:** 2026-12-06

Reglas de codificación para todo el workspace (backend, mobile, admin-web, verify-web). Las que se pueden automatizar están en `eslint.config.js` y fallan en `pnpm lint` (y en la integración continua cuando exista, [ADR-017](../adr/ADR-017-workspace-tooling-baseline.es.md)); las demás se revisan en code review. El código, los comentarios y los commits se escriben en inglés; los ejemplos de este documento también.

## 1. Nombres descriptivos

Un nombre debe decir **qué es** el valor, no su tipo ni su posición. Se lee sin mirar la declaración.

| Regla | Mal | Bien |
| --- | --- | --- |
| Mínimo 3 caracteres. Excepciones: `id` y `_` (valor ignorado). | `a`, `b`, `x`, `z`, `t`, `e` | `previous`, `candidate`, `collaborator` |
| Sin sufijos numéricos para distinguir variables. | `var1`, `user2`, `value3` | `currentUser`, `previousUser` |
| Sin nombres genéricos o abreviaturas crípticas: `tmp`, `temp`, `val`, `obj`, `arr`, `str`, `num`, `res`, `ret`, `cb`, `fn`, `idx`, `data`, `item`, `info`, `foo`, `bar`, `baz`. | `items.map((item) => ...)` | `badges.map((badge) => ...)` |
| Booleanos con prefijo de pregunta (`is`, `has`, `can`, `should`). | `active`, `expired` | `isActive`, `hasExpired` |
| Funciones con verbo; clases y tipos con sustantivo. | `collaborator()`, `Validate` | `findCollaborator()`, `CollaboratorValidator` |
| Constantes de módulo en `UPPER_SNAKE_CASE` solo si son verdaderamente constantes y exportadas (`UNIT_OF_WORK`); el resto, `camelCase`. | `m`, `ttl` | `ROTATION_INTERVAL_SECONDS`, `rotationIntervalSeconds` |
| Sin abreviaturas salvo las del dominio o del estándar (`id`, `url`, `http`, `ttl`, `hmac`, `uuid`). | `cfg`, `usr`, `ctx` | `config`, `user`, `context` |

### 1.1 Parámetros de callbacks y funciones anónimas

Se aplican las mismas reglas. El nombre del parámetro describe el elemento, no la operación.

```ts
// Mal
tokens.filter((t) => t.exp > now).map((t) => t.id);
const caseInsensitive = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Bien
tokens.filter((token) => token.expiresAt > now).map((token) => token.id);
const caseInsensitive = (previous: string, candidate: string) =>
  previous.toLowerCase() === candidate.toLowerCase();
```

Con un solo parámetro y un cuerpo de una expresión, el nombre sigue siendo obligatorio: no se usan `it`, `x` ni `_` para valores que sí se usan. `_` queda reservado para parámetros o variables **no usadas** (por ejemplo `_codePoint` en un `for...of` que solo cuenta). Un parámetro sin usar se escribe `_nombre`.

### 1.2 Parámetros de tipo genéricos

Prefijo `T` seguido de un nombre descriptivo en PascalCase. Nunca `T`, `U`, `K`, `V` sueltos.

```ts
// Mal
ifChanged<T>(current: T, next: T, equals: (a: T, b: T) => boolean): this

// Bien
ifChanged<TValue>(
  current: TValue,
  next: TValue,
  rules: (set: this) => unknown,
  equals: (previous: TValue, candidate: TValue) => boolean = sameValue,
): this
```

Ejemplos: `TValue`, `TResult`, `TConfig`, `TComparable`, `TDomain`, `TRecord` (como en `PersistenceMapper<TDomain, TRecord>`).

### 1.3 Excepciones aceptadas

- Identificadores que reproducen una notación externa con nombre propio (`IComparable<T>` en un comentario que cita el SDK original).
- Claves de propiedades de objetos que impone un formato externo (`id`, y las de cabeceras, JSON de terceros o columnas de base de datos). La regla de longitud no se aplica a propiedades, pero **sí** a variables y parámetros.
- Código generado.

Cualquier otra excepción se justifica con un comentario `eslint-disable-next-line <regla> -- <motivo>`; sin motivo no se acepta.

## 2. Aplicación automática

Las reglas viven en `eslint.config.js` (`pnpm lint`):

| Regla de ESLint | Qué impone |
| --- | --- |
| `id-length` (`min: 3`, excepciones `id`, `_`; propiedades fuera de alcance) | Longitud mínima de variables, parámetros y funciones. |
| `id-denylist` | Nombres genéricos de §1. |
| `id-match` | Sin sufijo numérico (`var1`). |
| `@typescript-eslint/naming-convention` (`typeParameter`) | Genéricos `T` + PascalCase descriptivo (§1.2). |

Lo que ESLint no detecta (nombre de booleanos, verbos, nombres engañosos) lo revisa el code review contra esta guía.

## 3. Cómo ampliar esta guía

Se añade una sección aquí, y si es automatizable, la regla en `eslint.config.js` en el mismo cambio. Mientras ningún código dependa de una regla, se edita en el sitio; esta guía no tiene historial de enmiendas. Actualizar también `coding-conventions.en.md`.
