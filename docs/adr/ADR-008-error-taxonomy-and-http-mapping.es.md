# ADR-008: Taxonomía de errores sin framework y traducción única a HTTP

> Versión en inglés: [ADR-008-error-taxonomy-and-http-mapping.en.md](ADR-008-error-taxonomy-and-http-mapping.en.md)

**Estado:** Aceptado (abierto a revisión cuando surjan casos nuevos) · **Fecha:** 2026-12-05 · **Relacionado:** RNF-SEG-01, RNF-SEG-03, RF-07, [reference-projects](../architecture/reference-projects.es.md) #6

## Contexto

- finance-app tiene una jerarquía `AppException` (`NotFound`, `Conflict`, `Unauthorized`, validación) y un único middleware que la traduce a 404/409/401/400; cualquier fallo de login devuelve el mismo mensaje.
- tareas-webapi lanza `NotFoundException` de `@nestjs/common` desde la capa de aplicación (acopla la aplicación a HTTP) y `Error` genérico desde el dominio (→ `500`).
- En gafete-system la verificación del QR es un punto sensible: respuestas distintas para "token inexistente", "token expirado", "token ya consumido" o "colaborador suspendido" permiten a un atacante sondear el sistema.

## Decisión

1. Jerarquía en `packages/domain/src/sdk/errors/` (dominio) y `packages/application/src/sdk/errors/` (aplicación), [ADR-009](ADR-009-backend-architecture.es.md), sin dependencias de NestJS: `DomainError` base con `code` estable; `DomainValidationError` (ADR-006), `NotFoundError`, `ConflictError`, `BusinessRuleViolationError`, `UnauthorizedError`; en la aplicación, además, `ForbiddenError` (autenticado sin el permiso que exige el caso de uso: CA-20, CA-41, CA-45, CA-51) y `RateLimitExceededError` (con el tiempo de espera restante; p. ej. el límite de emisión de RF-04, CA-29).
2. Un solo `ExceptionFilter` global en `packages/http-common` traduce: validación → `400`, regla de negocio → `422`, no encontrado → `404`, conflicto → `409`, no autenticado → `401`, sin permiso → `403`, límite de frecuencia → `429` con cabecera `Retry-After`, cualquier otro → `500` con mensaje genérico y el detalle solo en el log (con `event_id` / id de correlación).
3. Formato de error uniforme (`application/problem+json`: `type`, `title`, `status`, `code`, `errors[]`, `correlationId`). Sin trazas en la respuesta.
4. **Verificación de gafete:** todas las causas de rechazo (token inexistente, expirado, consumido; colaborador inactivo) devuelven la **misma** respuesta pública (p. ej. `404` con `code: BADGE_NOT_VERIFIABLE`). La causa real va solo a la auditoría (RF-09).

## Consecuencias

- Los *handlers* y el dominio son probables sin NestJS y no conocen códigos HTTP.
- Un único lugar decide el contrato de errores; añadir un tipo de error exige actualizar el filtro y su prueba.
- El cliente no puede distinguir por qué falla una verificación; el soporte depende de la auditoría y del `correlationId`.
