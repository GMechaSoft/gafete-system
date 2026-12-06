# ADR-009: Arquitectura del backend: monorepo pnpm, paquetes por capa y dos API en procesos separados

> Versión en inglés: [ADR-009-backend-architecture.en.md](ADR-009-backend-architecture.en.md)

**Estado:** Aceptado; §3, §4 y §8 modificados por [ADR-019](ADR-019-process-configuration-runtime-common.es.md) · **Fecha:** 2026-12-04 · **Relacionado:** RNF-ARC-01, RNF-ARC-02, RNF-ARC-05, RNF-MNT-01, RNF-SEG-04, RF-11, RF-12, ADR-003, ADR-004, ADR-006, ADR-007, ADR-008, ADR-010, ADR-011, ADR-017

## Contexto

- En TypeScript, dentro de un paquete, cualquier archivo puede importar cualquier otro archivo y cualquier dependencia instalada. Las fronteras de capa que solo se documentan, o que solo vigila un linter, se violan con facilidad. finance-app (.NET) separa capas en proyectos con referencias explícitas; en Node, el equivalente es un paquete con su propio `package.json` por capa.
- La app móvil (colaboradores y clientes) necesita endpoints accesibles desde internet, mientras que la web de Recursos Humanos y Administrador normalmente solo debe ser accesible en la red de la empresa. Con una sola API, las rutas administrativas quedarían expuestas y solo las protegería la autenticación.
- El repositorio contiene también la app móvil ([ADR-001](ADR-001-mobile-app.es.md)) y la web administrativa ([ADR-011](ADR-011-angular-admin-web.es.md)), que deben mantenerse sincronizadas con los contratos del backend.

## Decisión

### 1. Monorepo

Un solo repositorio git y un solo workspace **pnpm** (`pnpm-workspace.yaml`) orquestado con **Turborepo** (`turbo.json`). Los paquetes del backend usan `tsconfig` **project references**. pnpm, al no elevar dependencias, impide importar lo que un paquete no declara en su `package.json`.

### 2. Dos API en procesos separados

| API | Consumidores | Operaciones | Exposición |
| --- | --- | --- | --- |
| **Pública** (`apps/public-api`) | App móvil (colaborador y cliente) y web de verificación ([ADR-016](ADR-016-web-verification-and-manual-code.es.md)) | Inicio de sesión del dispositivo, cambio de contraseña inicial, emisión y refresco de QR, verificación de QR, ingesta de eventos de auditoría del dispositivo ([ADR-004](ADR-004-two-tier-async-audit.es.md)) | Internet |
| **Administrativa** (`apps/admin-api`) | Web Angular | Gestión de colaboradores, cuentas administrativas y roles, regeneración de contraseñas, restablecimiento de llaves, asistente del primer Administrador, recuperación | Solo red interna |

- Las dos despachan los mismos comandos y consultas, y comparten dominio, aplicación e infraestructura (los mismos PostgreSQL, Redis y RabbitMQ). Ninguna regla se duplica por API; una acción administrativa, como revocar una sesión, se refleja de inmediato en la pública.
- **Autenticación independiente:** la pública solo acepta credenciales de dispositivo de colaborador (y ninguna en la verificación del cliente); la administrativa solo acepta sesiones administrativas con segundo factor ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)). Un token de una no vale en la otra (emisor o audiencia distintos). La red interna es una defensa adicional, no un sustituto de la autenticación.
- Puerto, CORS, límites de peticiones y contrato OpenAPI se configuran por separado en cada proceso.

### 3. Ejecutables (`apps/`)

Cada ejecutable es su propio **composition root**. Su carpeta `src/composition/` (módulo raíz, enlace de puertos con adaptadores, configuración y `main.ts`) es el único lugar que conoce adaptadores concretos.

| App | Contenido |
| --- | --- |
| `apps/public-api` | `src/http/<feature>/`: controladores y DTO de transporte de la API pública |
| `apps/admin-api` | `src/http/<feature>/`: controladores y DTO de transporte de la API administrativa |
| `apps/worker-audit` | `src/consumers/`: consumidores de RabbitMQ ([ADR-004](ADR-004-two-tier-async-audit.es.md)) |
| `apps/mobile` | App Expo; solo importa `@gafete/contracts` |
| `apps/admin-web` | App Angular; solo importa `@gafete/contracts` |
| `apps/verify-web` | SPA pública en React + Vite para verificar desde el navegador, integrable por iframe ([ADR-016](ADR-016-web-verification-and-manual-code.es.md)); solo importa `@gafete/contracts` |

Como los controladores viven en la app que los expone, las rutas administrativas ni siquiera se compilan en el proceso público.

### 4. Paquetes (`packages/`)

Dentro de cada paquete de capa, el código se organiza por funcionalidad (`collaborator/`, `device-session/`, `badge/`, `admin-identity/`, `audit/`…).

| Paquete | Contenido | Depende de |
| --- | --- | --- |
| `@core/domain` | Agregados, objetos de valor, eventos y puertos de dominio (repositorios, `BadgeTokenStore`, `Clock`…). En `src/sdk/` está el código que no conoce el negocio y se puede llevar a otro proyecto: `ValidationSet`, `DomainError`, `DomainValidationError` y tipos base. | **Nada** |
| `@core/application` | Comandos, consultas y handlers (`@nestjs/cqrs`; el handler **es** el caso de uso). También DTO de aplicación, puertos de lectura con sus modelos, puertos transversales (`UnitOfWork`, `AuditPublisher`, `AuditLogWriter`, `AuditLogReader`, `AuditArchive`…) y, en `src/sdk/`, los errores de aplicación. | `@core/domain`, `@nestjs/cqrs` |
| `@adapters/http-common` | Filtro global `problem+json`, guards, pipes y validación de configuración, compartidos por ambas API. | `@core/application` |
| `@adapters/persistence-common` | Contrato `PersistenceMapper` y utilidades de mapeo comunes a cualquier almacén ([ADR-007](ADR-007-explicit-mapping-and-factories.es.md)). | Nada |
| `@adapters/persistence-typeorm-base` | Entidades TypeORM, mapeadores dominio ↔ ORM, repositorios genéricos, implementación de `UnitOfWork` y del registro liviano de auditoría (`AuditLogWriter`, `AuditLogReader`, [ADR-004](ADR-004-two-tier-async-audit.es.md)). Usa tipos de columna portables y ningún driver. | `@core/domain`, `@core/application`, `persistence-common`, `typeorm` |
| `@adapters/persistence-typeorm-postgres` | `data-source`, driver `pg`, migraciones y especializaciones propias de PostgreSQL. | `persistence-typeorm-base` |
| `@adapters/token-store-redis` | `BadgeTokenStore` ([ADR-010](ADR-010-identifiers-and-qr-tokens.es.md)) y límite de emisión, sobre el protocolo Redis (servidor Valkey, [ADR-017](ADR-017-workspace-tooling-baseline.es.md)). | `@core/domain`, `@core/application`, `persistence-common` |
| `@adapters/messaging-rabbitmq` | Publicador y consumidor (`amqplib`). | `@core/application` |
| `@adapters/audit-archive-s3` | `AuditArchive`: archivo inmutable de auditoría en almacenamiento compatible con S3 con Object Lock (`@aws-sdk/client-s3`, [ADR-004](ADR-004-two-tier-async-audit.es.md)). | `@core/application` |
| `@adapters/security` | Hash de contraseñas, CSPRNG y WebAuthn. | `@core/domain`, `@core/application` |
| `@gafete/contracts` | Tipos generados desde los contratos OpenAPI público y administrativo. | Nada |

Solo existe el motor PostgreSQL ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md)). Para añadir otro se crea un paquete hermano `persistence-typeorm-<motor>` que hereda de la base. Dominio y aplicación no cambian; en las apps solo cambia el enlace en `composition/`.

### 5. Qué ve la capa HTTP

`apps/*/src/http` y `@adapters/http-common` importan solo `@core/application`, nunca `@core/domain`. Lo que necesitan del dominio se reexporta desde el punto de entrada de la aplicación: los **tipos de error**, que el filtro traduce a HTTP ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md)), y los **límites de validación**, para que los DTO de transporte usen las mismas constantes que valida el dominio ([ADR-006](ADR-006-domain-validation-sdk.es.md)):

```ts
// @core/application: public entry point
export { CollaboratorLimits } from '@core/domain';

// apps/admin-api/src/http/collaborator/onboard-collaborator.request.ts
@MaxLength(CollaboratorLimits.NAME_MAX_LENGTH)
readonly name!: string;
```

### 6. Transacciones: las controla la aplicación

- `UnitOfWork` es un puerto de `@core/application`, y el handler define el límite de la transacción (`unitOfWork.run(...)`).
- Agregados y servicios de dominio toman las decisiones de negocio (qué cambia, cuándo es válido, qué evento se emite) y pueden usar puertos de dominio, pero **no** abren ni confirman transacciones.
- Se modifica un agregado por transacción, y cuando un caso de uso afecta a varios se coordinan con eventos de dominio. Se acepta una excepción cuando la seguridad exige atomicidad, como regenerar la contraseña y revocar la sesión del dispositivo ([ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md)).

```ts
// RegenerateCollaboratorPasswordHandler
await this.unitOfWork.run(async () => {
  const collaborator = await this.collaborators.findById(command.collaboratorId);
  collaborator.regenerateInitialPassword(secret, this.clock); // domain decision
  await this.collaborators.save(collaborator);
  await this.deviceSessions.revokeFor(collaborator.id);
});
this.auditPublisher.publish(event); // after commit, never blocking
```

Fundamento: Evans (*Domain-Driven Design*), Vernon (*Implementing DDD*: el servicio de aplicación controla la transacción, un agregado por transacción) y Fowler (*PoEAA*: Unit of Work en la capa de servicio).

### 7. Convenciones

- Los puertos son interfaces sin prefijo `I` (`CollaboratorRepository`), con un token `Symbol` exportado junto a ellas (`COLLABORATOR_REPOSITORY`), porque las interfaces no existen en tiempo de ejecución.
- Los adaptadores llevan un nombre limpio dentro de su paquete (`TypeOrmCollaboratorRepository`, `RedisBadgeTokenStore`). Una especialización de motor lleva el prefijo del motor (`PostgresCollaboratorRepository`).
- La inyección de dependencias es la nativa de NestJS (sin InversifyJS ni tsyringe). No hay servicios de aplicación separados del handler.

### 8. Cumplimiento

1. **Físico:** pnpm estricto y project references. Un paquete no compila si importa algo que no declara.
2. **Estático (`pnpm lint:arch`, se ejecuta en local; la integración continua lo llamará cuando exista, [ADR-017](ADR-017-workspace-tooling-baseline.es.md)):** `dependency-cruiser` comprueba que:
   - ninguna funcionalidad importe los internos de otra (se comunican por eventos o puertos de aplicación);
   - `sdk/` no importe código de negocio;
   - `apps/*/src/http` no importe `@core/domain` ni `@adapters/*` (salvo `http-common`);
   - `apps/public-api` y `apps/admin-api` no se importen entre sí;
   - `apps/mobile`, `apps/admin-web` y `apps/verify-web` solo importen `@gafete/contracts`.

### 9. Riesgo conocido

Los SDK recientes de Expo soportan Metro con las instalaciones aisladas de pnpm. Si aparece un fallo que no se pueda resolver, la salida es `node-linker=hoisted` en todo el workspace. Eso debilita el aislamiento físico del punto 8.1, pero las reglas estáticas siguen aplicándose.

## Alternativas descartadas

- **Un solo paquete con `src/shared` + `src/modules`:** las fronteras dependerían solo del linter.
- **Una sola API con prefijos `/public` y `/admin` filtrados en el proxy, o un proceso escuchando en dos puertos:** el código administrativo seguiría cargado en el proceso expuesto, y no se podrían escalar ni desplegar por separado.
- **Dos servicios con su propio dominio:** duplicaría reglas y obligaría a sincronizar datos (RNF-ARC-05).
- **Tres workspaces independientes (backend, móvil, web):** aísla Expo, pero obliga a mantener tres lockfiles y a sincronizar los contratos con un script.
- **Núcleo reutilizable en un paquete aparte importado por el dominio:** el dominio dejaría de no tener dependencias. Si `sdk/` se reutiliza en otro proyecto, se extraerá entonces.
- **Varios motores de base de datos desde el inicio:** no hay requerimiento que lo pida; la base TypeORM deja la puerta abierta.

## Consecuencias

- Las fronteras de capa fallan en la compilación, no solo en el lint, y las rutas administrativas no existen en el proceso expuesto a internet.
- Una funcionalidad queda repartida en varios paquetes, y hay más archivos `package.json`/`tsconfig` que mantener.
- Hay dos imágenes y dos contratos OpenAPI. La API pública escala según el tráfico de verificación sin arrastrar la administrativa.
- Turborepo construye y prueba solo lo afectado, y un cambio de contrato rompe móvil y web en el mismo cambio.
- WebAuthn exige HTTPS y un dominio para el RP ID, así que la web debe servirse con un nombre de dominio interno y un certificado válido, no por IP.
- Los comandos reales de construcción, lint y pruebas se documentarán en `CLAUDE.md` al crear el andamiaje.
