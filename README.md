# Gafete Digital

> English version: [README.en.md](README.en.md)

**Verificación de identidad del personal en segundos, con datos que salen de los registros de su empresa.**

![Flujo de verificación de Gafete Digital: el colaborador confirma su identidad con la huella, el cliente escanea o digita el código y el sistema muestra la ficha oficial con el recordatorio de comparar la foto](docs/assets/verification-flow.es.png)

> **Estado del proyecto:** en desarrollo. Los requisitos y la arquitectura están definidos ([documentación técnica](#documentación-técnica)); la construcción del software está en curso.

## ¿Quién está realmente en su puerta?

Un gafete de plástico no prueba que quien lo lleva siga trabajando en su empresa. Se puede prestar, copiar, falsificar o conservar después de la salida.

Sus clientes necesitan confirmar la identidad de quien los visita en segundos y sin trámites. **Gafete Digital** responde con datos que salen de sus propios registros, en el momento de la visita.

## Cómo funciona

El gafete vive en el teléfono del colaborador y cada verificación se consulta contra los registros de su empresa.

1. **El colaborador confirma su identidad.** Abre el gafete con su huella; la app muestra su foto, sus datos y un código temporal (QR y texto).
2. **El cliente verifica en recepción.** Escanea el QR o digita el código, con la app o desde cualquier navegador, sin registrarse.
3. **El sistema muestra la ficha oficial.** El servidor valida el código contra la base de datos y devuelve la foto y los datos del colaborador activo.

Quien recibe la visita compara la foto de la pantalla con la persona que tiene delante. La propia pantalla se lo recuerda.

## Lo que gana su empresa

| Preocupación | Cómo la resuelve Gafete Digital |
| --- | --- |
| Alguien reenvía una foto del código | Cada código sirve una sola vez y caduca en unos 2 minutos. |
| Una persona ya no trabaja con usted | Al suspenderla o retirarla, su gafete deja de verificar. |
| Teléfono prestado o perdido | El gafete pide huella o rostro seguro cada vez que se abre. |
| Gafete en varios teléfonos | Solo un dispositivo activo por colaborador. |
| Datos personales expuestos | El código no contiene datos personales. El cliente ve solo lo mínimo para identificar. |
| Clientes que no quieren instalar nada | Verifican desde el navegador, también dentro de la página web de su empresa. |
| Saber qué ocurrió | Se registran accesos, verificaciones y cambios de personal sin demorar la operación. |

**Su marca y su instalación.** Cada empresa tiene una instalación propia, que no comparte datos con otras. La página de verificación lleva su logo, colores y textos.

**Seguridad ajustable.** Usted decide si el código se puede digitar y cuántos caracteres tiene. Cuanto más largo, más difícil de adivinar; para uso real recomendamos 6 o más.

## Administración sencilla y controlada

Recursos Humanos gestiona al personal desde un portal web, pensado para usarse solo dentro de la red de la empresa. El acceso exige contraseña y una llave de acceso (*passkey*), como la huella del propio equipo.

| Rol | Qué puede hacer |
| --- | --- |
| Colaborador | Mostrar su propio gafete. |
| Recursos Humanos, consulta | Ver los datos y el estado de los colaboradores, sin modificarlos. |
| Recursos Humanos, gestión | Dar de alta, editar, suspender o retirar personal, regenerar contraseñas y administrar cuentas de Recursos Humanos. |
| Administrador | Todo lo anterior y, además, habilitar administradores y restablecer sus llaves de acceso. |

## Qué incluye

Gafete Digital reúne la app, la verificación web y la administración del personal en una sola solución.

| Primera versión | Evolución prevista |
| --- | --- |
| App Android para colaboradores y clientes | App para iPhone (los clientes con iPhone ya pueden verificar por navegador) |
| Verificación desde cualquier navegador | Identificación del cliente que verifica |
| Portal web de Recursos Humanos y Administrador | Consulta del historial de auditoría en el portal |
| Registro de accesos, verificaciones y cambios | Invitación al colaborador por correo |
| Ubicación opcional del cliente | Visitas autorizadas con antelación y ubicación obligatoria |

Para usar su gafete, cada colaborador necesita un teléfono Android con biometría de seguridad alta (nivel 3), normalmente la huella. La verificación requiere conexión a internet.

## Tecnología que la respalda

Gafete Digital se apoya en tecnologías ampliamente usadas en la industria, lo que facilita su mantenimiento y evolución.

| Parte de la solución | Tecnología | Para qué sirve |
| --- | --- | --- |
| App móvil | React Native y Expo | Gafete del colaborador y escaneo del cliente. |
| Página de verificación | React | Verificar desde cualquier navegador. |
| Portal de administración | Angular | Gestión del personal y las cuentas. |
| Servidor | Node.js, NestJS y TypeScript | Aplicar las reglas de seguridad y negocio. |
| Datos del personal | PostgreSQL | Guardar la información oficial. |
| Códigos temporales | Valkey (compatible con Redis) | Validar rápido y hacer que cada código caduque. |
| Registro de actividad | RabbitMQ, PostgreSQL y almacenamiento de objetos S3 inmutable | Registrar lo ocurrido sin demorar la operación y sin que se pueda alterar después. |
| Acceso seguro | Biometría del teléfono y llaves de acceso (*passkeys*) | Proteger el gafete y el portal. |
| Instalación | Contenedores Docker | Desplegar de forma consistente en distintos entornos. |

## Licencia

Código visible con fines de evaluación, no de código abierto. Puede ver, clonar, ejecutar con datos de prueba y modificar el proyecto para evaluarlo; el uso productivo o comercial requiere un acuerdo con el titular (servicio administrado, instalación propia o entrega del código fuente). Condiciones completas en [LICENSE.md](LICENSE.md). Contacto: gmechasoft@gmail.com.

## Documentación técnica

Sistema de gafete digital verificable: app móvil unificada Cliente/Colaborador, verificación web en React, interfaz administrativa en Angular y backend NestJS. Puntos de entrada: la historia [HU-001](docs/stories/HU-001/README.es.md) (requerimientos y criterios de aceptación) y la [arquitectura objetivo](docs/architecture/overview.es.md).

### Mapa

| Carpeta | Contenido |
| --- | --- |
| [`stories/`](docs/stories/) | Historias de usuario. Cada historia es una carpeta `HU-NNN/` con su resumen (`README`), requerimientos funcionales y no funcionales. |
| [`architecture/`](docs/architecture/) | Arquitectura objetivo del sistema y discusiones técnicas transversales (p. ej. análisis de proyectos de referencia y [convenciones de código](docs/architecture/coding-conventions.es.md)). |
| [`adr/`](docs/adr/) | Architecture Decision Records, uno por archivo: `ADR-NNN-<slug>`. |
| [`assets/`](docs/assets/) | Imágenes usadas por la documentación y por este `README`. Si una imagen contiene texto, su nombre lleva el sufijo de idioma (`<nombre>.es.png`). |

### Convenciones

- **Bilingüe:** cada documento de `docs/` existe como `<nombre>.es.md` (fuente de verdad) y `<nombre>.en.md` (traducción). Este `README.md` es la excepción por ser la portada en GitHub: está en español y su traducción es [`README.en.md`](README.en.md). Se actualizan juntos.
- **Identificadores neutrales al idioma:** `HU-NNN`, `RF-NN`, `RNF-<CAT>-NN` y `ADR-NNN` son iguales en ambas versiones, para poder citarlos en código, pruebas y commits.
- **Categorías de RNF:** `SEG` seguridad, `PRI` privacidad, `RND` rendimiento, `ESC` escalabilidad, `ARC` arquitectura, `MNT` mantenibilidad, `UX` experiencia de uso.
- **Estados de ADR:** `Propuesto` → `Aceptado` → (`Reemplazado por ADR-NNN` | `Obsoleto`). Mientras ningún código se apoye en un ADR, se edita en su propio archivo y refleja la decisión vigente (el historial queda en git). Cuando ya hay código que depende de él, deja de reescribirse: se modifica o reemplaza con uno nuevo.
- **Requerimientos vs. decisiones:** los requerimientos dicen *qué* debe cumplirse; el *cómo* y su porqué van en ADRs o en `docs/architecture/`.

### Índice de ADRs

| ADR | Título | Estado |
| --- | --- | --- |
| [001](docs/adr/ADR-001-mobile-app.es.md) | App móvil unificada: React Native + Expo Go, solo Android, puertos de plataforma | Aceptado |
| [002](docs/adr/ADR-002-collaborator-authentication-and-device-session.es.md) | Autenticación del colaborador: biometría fuerte, bloqueo en primer plano, sesión de dispositivo única y revocable | Aceptado |
| [003](docs/adr/ADR-003-redis-tokens-postgresql-master-data.es.md) | Redis para tokens efímeros y PostgreSQL para datos maestros | Aceptado |
| [004](docs/adr/ADR-004-two-tier-async-audit.es.md) | Auditoría asíncrona en dos niveles vía RabbitMQ | Aceptado |
| [005](docs/adr/ADR-005-progressive-extensibility.es.md) | Extensibilidad progresiva (clientes, ubicación, visitas) | Aceptado |
| [006](docs/adr/ADR-006-domain-validation-sdk.es.md) | SDK de validación de dominio | Aceptado |
| [007](docs/adr/ADR-007-explicit-mapping-and-factories.es.md) | Mapeadores explícitos y fábricas `create` / `reconstitute` | Aceptado |
| [008](docs/adr/ADR-008-error-taxonomy-and-http-mapping.es.md) | Taxonomía de errores y traducción única a HTTP | Aceptado |
| [009](docs/adr/ADR-009-backend-architecture.es.md) | Arquitectura del backend: monorepo pnpm, paquetes por capa, dos API en procesos separados | Aceptado; modificado por 019 |
| [010](docs/adr/ADR-010-identifiers-and-qr-tokens.es.md) | Identificadores UUIDv7 y códigos de verificación opacos | Aceptado |
| [011](docs/adr/ADR-011-angular-admin-web.es.md) | Interfaz web administrativa en Angular | Aceptado |
| [012](docs/adr/ADR-012-initial-access-provisioning-port.es.md) | Puerto de provisión del acceso inicial | Aceptado |
| [013](docs/adr/ADR-013-passkey-second-factor-for-admin-web.es.md) | Segundo factor con llaves de acceso en la interfaz web | Aceptado |
| [014](docs/adr/ADR-014-admin-setup-and-recovery-code.es.md) | Código de servidor para el primer Administrador y la recuperación | Aceptado |
| [015](docs/adr/ADR-015-admin-web-session.es.md) | Sesión de la interfaz web: cookie HttpOnly, sesión en servidor y «Mantener sesión activa» con tope | Aceptado |
| [016](docs/adr/ADR-016-web-verification-and-manual-code.es.md) | Verificación desde el navegador: web ligera en React, integrable por iframe, y un único código configurable | Aceptado |
| [017](docs/adr/ADR-017-workspace-tooling-baseline.es.md) | Base de herramientas del workspace: versiones, ESM, Vitest, ESLint, contratos, logging y entorno local | Aceptado; modificado por 018, 019 y 020 |
| [018](docs/adr/ADR-018-password-hashing-argon2id-node-crypto.es.md) | Hash de contraseñas con Argon2id de `node:crypto`, sobre la última versión estable de Node | Aceptado |
| [019](docs/adr/ADR-019-process-configuration-runtime-common.es.md) | Configuración y arranque de procesos: paquete `runtime-common` y un esquema por adaptador | Aceptado |
| [020](docs/adr/ADR-020-frontend-scaffolding.es.md) | Andamiaje de los frontends: capas, versiones de Expo, cliente tipado de la API, pruebas y lint | Aceptado |
| [021](docs/adr/ADR-021-collaborator-onboarding.es.md) | Alta de colaborador: datos, credencial inicial y autorización en la capa de aplicación | Aceptado |
| [022](docs/adr/ADR-022-typeorm-persistence-and-integration-tests.es.md) | Persistencia con TypeORM: unidad de trabajo, unicidad y pruebas de integración | Aceptado |
| [023](docs/adr/ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md) | Contraseñas elegidas, límite de intentos de inicio de sesión y flujo del asistente del primer Administrador | Aceptado |
| [024](docs/adr/ADR-024-admin-sign-in-and-session-api.es.md) | API de inicio de sesión y sesión de la interfaz web administrativa | Aceptado |
