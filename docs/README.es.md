# Documentación de gafete-system

> Versión en inglés: [README.en.md](README.en.md)

Sistema de gafete digital verificable (laboratorio personal): app móvil unificada Cliente/Colaborador, interfaz web administrativa (Angular) y backend NestJS.

## Mapa

| Carpeta | Contenido |
| --- | --- |
| [`stories/`](stories/) | Historias de usuario. Cada historia es una carpeta `HU-NNN/` con su resumen (`README`), requerimientos funcionales y no funcionales. |
| [`architecture/`](architecture/) | Arquitectura objetivo del sistema y discusiones técnicas transversales (p. ej. análisis de proyectos de referencia). |
| [`adr/`](adr/) | Architecture Decision Records, uno por archivo: `ADR-NNN-<slug>`. |

## Convenciones

- **Bilingüe:** cada documento existe como `<nombre>.es.md` (fuente de verdad) y `<nombre>.en.md` (traducción). Se actualizan juntos.
- **Identificadores neutrales al idioma:** `HU-NNN`, `RF-NN`, `RNF-<CAT>-NN` y `ADR-NNN` son iguales en ambas versiones, para poder citarlos en código, pruebas y commits.
- **Categorías de RNF:** `SEG` seguridad, `PRI` privacidad, `RND` rendimiento, `ESC` escalabilidad, `ARC` arquitectura, `MNT` mantenibilidad, `UX` experiencia de uso.
- **Estados de ADR:** `Propuesto` → `Aceptado` → (`Reemplazado por ADR-NNN` | `Obsoleto`). Mientras ningún código se apoye en un ADR, se edita en su propio archivo y refleja la decisión vigente (el historial queda en git). Cuando ya hay código que depende de él, deja de reescribirse: se modifica o reemplaza con uno nuevo.
- **Requerimientos vs. decisiones:** los requerimientos dicen *qué* debe cumplirse; el *cómo* y su porqué van en ADRs o en `architecture/`.

## Índice de ADRs

| ADR | Título | Estado |
| --- | --- | --- |
| [001](adr/ADR-001-mobile-app.es.md) | App móvil unificada: React Native + Expo Go, solo Android, puertos de plataforma | Aceptado |
| [002](adr/ADR-002-collaborator-authentication-and-device-session.es.md) | Autenticación del colaborador: biometría fuerte, bloqueo en primer plano, sesión de dispositivo única y revocable | Aceptado |
| [003](adr/ADR-003-redis-tokens-postgresql-master-data.es.md) | Redis para tokens efímeros y PostgreSQL para datos maestros | Aceptado |
| [004](adr/ADR-004-two-tier-async-audit.es.md) | Auditoría asíncrona en dos niveles vía RabbitMQ | Aceptado |
| [005](adr/ADR-005-progressive-extensibility.es.md) | Extensibilidad progresiva (clientes, ubicación, visitas) | Aceptado |
| [006](adr/ADR-006-domain-validation-sdk.es.md) | SDK de validación de dominio | Aceptado |
| [007](adr/ADR-007-explicit-mapping-and-factories.es.md) | Mapeadores explícitos y fábricas `create` / `reconstitute` | Aceptado |
| [008](adr/ADR-008-error-taxonomy-and-http-mapping.es.md) | Taxonomía de errores y traducción única a HTTP | Aceptado |
| [009](adr/ADR-009-backend-architecture.es.md) | Arquitectura del backend: monorepo pnpm, paquetes por capa, dos API en procesos separados | Aceptado |
| [010](adr/ADR-010-identifiers-and-qr-tokens.es.md) | Identificadores UUIDv7 y códigos de verificación opacos | Aceptado |
| [011](adr/ADR-011-angular-admin-web.es.md) | Interfaz web administrativa en Angular | Aceptado |
| [012](adr/ADR-012-initial-access-provisioning-port.es.md) | Puerto de provisión del acceso inicial | Aceptado |
| [013](adr/ADR-013-passkey-second-factor-for-admin-web.es.md) | Segundo factor con llaves de acceso en la interfaz web | Aceptado |
| [014](adr/ADR-014-admin-setup-and-recovery-code.es.md) | Código de servidor para el primer Administrador y la recuperación | Aceptado |
| [015](adr/ADR-015-admin-web-session.es.md) | Sesión de la interfaz web: cookie HttpOnly, sesión en servidor y «Mantener sesión activa» con tope | Aceptado |
| [016](adr/ADR-016-web-verification-and-manual-code.es.md) | Verificación desde el navegador: web ligera en React, integrable por iframe, y un único código configurable | Aceptado |
