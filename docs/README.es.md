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
- **Estados de ADR:** `Propuesto` → `Aceptado` → (`Reemplazado por ADR-NNN` | `Obsoleto`). Un ADR aceptado no se reescribe: se reemplaza con uno nuevo.
- **Requerimientos vs. decisiones:** los requerimientos dicen *qué* debe cumplirse; el *cómo* y su porqué van en ADRs o en `architecture/`.

## Índice de ADRs

| ADR | Título | Estado |
| --- | --- | --- |
| [001](adr/ADR-001-unified-mobile-app.es.md) | Aplicación móvil unificada con selección de rol | Aceptado |
| [002](adr/ADR-002-strong-biometrics-and-renewal-window.es.md) | Biometría fuerte, bloqueo en primer plano y límite de renovación | Aceptado (modificado por 011) |
| [003](adr/ADR-003-redis-tokens-postgresql-master-data.es.md) | Redis para tokens efímeros y PostgreSQL para datos maestros | Aceptado |
| [004](adr/ADR-004-two-tier-async-audit.es.md) | Auditoría asíncrona en dos niveles vía RabbitMQ | Aceptado |
| [005](adr/ADR-005-progressive-extensibility.es.md) | Extensibilidad progresiva (clientes, ubicación, visitas) | Aceptado |
| [006](adr/ADR-006-domain-validation-sdk.es.md) | SDK de validación de dominio | Propuesto |
| [007](adr/ADR-007-explicit-mapping-and-factories.es.md) | Mapeadores explícitos y fábricas `create` / `reconstitute` | Propuesto |
| [008](adr/ADR-008-error-taxonomy-and-http-mapping.es.md) | Taxonomía de errores y traducción única a HTTP | Propuesto |
| [009](adr/ADR-009-shared-kernel-and-architecture-tests.es.md) | Núcleo compartido y fronteras verificadas por herramienta | Propuesto |
| [010](adr/ADR-010-identifiers-and-qr-tokens.es.md) | Identificadores UUIDv7 y tokens de QR opacos | Propuesto |
| [011](adr/ADR-011-persistent-device-session-and-device-credential.es.md) | Sesión persistente y credencial del dispositivo como alternativa (modifica 002) | Aceptado (modificado por 013 y 017) |
| [012](adr/ADR-012-angular-admin-web.es.md) | Interfaz web administrativa en Angular | Aceptado |
| [013](adr/ADR-013-android-first-with-platform-ports.es.md) | Entregable solo Android, puertos de plataforma y política de autenticación local (modifica 011) | Aceptado (modificado por 015) |
| [014](adr/ADR-014-initial-access-provisioning-port.es.md) | Puerto de provisión del acceso inicial | Aceptado |
| [015](adr/ADR-015-android-mvp-strong-biometrics-only.es.md) | Android en el entregable mínimo: solo biometría de nivel 3 (modifica 013) | Aceptado |
| [016](adr/ADR-016-passkey-second-factor-for-admin-web.es.md) | Segundo factor con llaves de acceso en la interfaz web | Aceptado (ampliado por 017) |
| [017](adr/ADR-017-single-device-session-and-mobile-passkeys.es.md) | Sesión de dispositivo única y revocable, y llaves de acceso en el móvil (modifica 011) | Aceptado (modificado por 018) |
| [018](adr/ADR-018-expo-go-mobile-toolchain.es.md) | React Native + Expo; entregable mínimo limitado a Expo Go (modifica 017) | Aceptado |
| [019](adr/ADR-019-admin-setup-and-recovery-code.es.md) | Código de servidor para el primer Administrador y la recuperación | Aceptado (modificado por 020) |
| [020](adr/ADR-020-server-code-hardening-deferred.es.md) | Código de servidor mínimo; endurecimiento antes de producción (modifica 019) | Aceptado |
| [021](adr/ADR-021-separate-public-and-admin-apis.es.md) | API pública y API administrativa como procesos separados sobre la misma capa de aplicación | Aceptado |
