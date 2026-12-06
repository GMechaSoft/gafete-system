# ADR-006: SDK de validación de dominio (port de `ValidationSet` de finance-app)

> Versión en inglés: [ADR-006-domain-validation-sdk.en.md](ADR-006-domain-validation-sdk.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** RNF-SEG-03, RNF-ARC-01, [reference-projects](../architecture/reference-projects.es.md) #1–2

## Contexto

- En finance-app, `ValidationSet` acumula todos los errores de una operación con reglas fluidas y lanza una sola `ValidationSetException`, que el borde traduce a `400`. Los límites viven como constantes del modelo y la validación de aplicación (FluentValidation) los reutiliza.
- En tareas-webapi, el dominio lanza `Error` genérico con el primer fallo y, sin filtro global, la API responde `500`; los límites de los DTO se escriben a mano.
- gafete-system exige rechazar cadenas vacías o de solo espacios, aplicar límites y no responder `500` ante errores de validación (RNF-SEG-03).

## Decisión

1. Crear en `packages/domain/src/sdk/validation/` ([ADR-009](ADR-009-backend-architecture.es.md)) un `ValidationSet` en TypeScript sin dependencias:
   - Se porta el catálogo completo de reglas de finance-app, ya probado allí, con sus pruebas: presencia (`notNull`, `notEmpty`, `notBlank`), rangos con extremos incluidos donde el nombre lo indica (`greaterThan`, `greaterOrEqualTo`, `lessThan`, `lessOrEqualTo`, `between`, `lengthBetween`), conjuntos (`oneOf`, que sustituye las comprobaciones de enumeraciones), condición propia (`check`, `addError`) y composición (`ifChanged`). Se añade `matches`, que finance-app no tenía. La tabla de equivalencias está en la documentación de la clase.
   - Diferencias propias de TypeScript: las reglas que no son de presencia ignoran `null`/`undefined` (un campo ausente da un solo error); `NaN` y las fechas inválidas no superan las reglas de rango; la longitud se cuenta en puntos de código Unicode; `ifChanged` compara las fechas por instante. `AddIsNotDefaultValidation` no tiene equivalente, porque TypeScript no tiene `default(T)`.
   - El mensaje general del conjunto pasa a ser un **código** de error de la operación (p. ej. `COLLABORATOR_INVALID_FOR_CREATE`).
   - Cada error es `{ field, code, params }`; **no** se formatean mensajes en el dominio. El filtro de errores (ADR-008) los traduce.
   - `throwIfInvalid()` lanza `DomainValidationError`, con ese código y todos los errores acumulados.
2. Los límites son constantes exportadas por el dominio (p. ej. `CollaboratorLimits.NAME_MAX_LENGTH`). `@core/application` las reexporta y los DTO de transporte de `apps/*/src/http` las importan desde allí en sus decoradores de class-validator ([ADR-009](ADR-009-backend-architecture.es.md) §5): una sola fuente.
3. Validación en dos niveles, como en finance-app: class-validator en el borde (forma, tipos, longitudes; `ValidationPipe` con `whitelist`, `forbidNonWhitelisted`, `transform`) y `ValidationSet` en el dominio (invariantes y reglas que solo el dominio conoce).
4. En vez de *RuleSets*, un DTO por caso de uso, derivado con `PickType` / `PartialType` cuando comparten campos.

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

## Consecuencias

- El cliente recibe todos los errores de una vez, con códigos estables que la app móvil puede traducir.
- Se duplica parte de la validación (borde y dominio) de forma intencional; las constantes compartidas evitan que diverjan.
- Se mantiene código propio pequeño en lugar de adoptar una librería (zod, joi) dentro del dominio; si crece demasiado, revisar esta decisión.
