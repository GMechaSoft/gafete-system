# ADR-017: Base de herramientas del workspace: versiones, ESM, Vitest, ESLint, contratos, logging y entorno local

> Versión en inglés: [ADR-017-workspace-tooling-baseline.en.md](ADR-017-workspace-tooling-baseline.en.md)

**Estado:** Aceptado; §1 (Node.js) modificado por [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md), §6 por [ADR-019](ADR-019-process-configuration-runtime-common.es.md) y §4 (lint de la app móvil) por [ADR-020](ADR-020-frontend-scaffolding.es.md) · **Fecha:** 2026-12-06 · **Relacionado:** RNF-SEG-03, RNF-MNT-01, RNF-ARC-01, [ADR-001](ADR-001-mobile-app.es.md), [ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md), [ADR-004](ADR-004-two-tier-async-audit.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-011](ADR-011-angular-admin-web.es.md), [ADR-016](ADR-016-web-verification-and-manual-code.es.md)

## Contexto

- [ADR-009](ADR-009-backend-architecture.es.md) fija la estructura del monorepo y las fronteras entre capas, pero no las herramientas con las que se compila, prueba, revisa y ejecuta en local.
- Hay que decidirlas antes de crear el andamiaje: cambiarlas después obliga a tocar todos los paquetes.
- A la fecha de este ADR, TypeScript 7 (compilador nativo) ya está publicado, pero typescript-eslint y Angular 22 solo admiten TypeScript `>=6.0 <6.1`. NestJS 12 se publica como ESM (`"type": "module"`).
- La plataforma de integración y despliegue continuos (CI/CD) la elegirá cada cliente; no se trabaja en ella hasta las etapas finales.

## Decisión

### 1. Versiones de referencia (2026-12-06)

| Pieza | Versión | Notas |
| --- | --- | --- |
| Node.js | **26 LTS** | `.nvmrc` e imágenes `node:26-alpine`. `engines.node: >=24.11`, el mínimo que exige TypeORM, para admitir también la LTS 24 en mantenimiento. |
| pnpm | **12** | Fijado con `packageManager` y Corepack. |
| Turborepo | 2 | |
| TypeScript | **6.0** en todo el workspace | Se pasa a 7 en un solo cambio cuando typescript-eslint y Angular lo admitan. |
| NestJS / `@nestjs/cqrs` | 12 | |
| TypeORM | 1.x | |
| Expo SDK | 58 | La versión que soporte Expo Go en cada momento ([ADR-001](ADR-001-mobile-app.es.md)). |
| Angular | 22 | [ADR-011](ADR-011-angular-admin-web.es.md). |
| React / Vite | 19 / 8 | `apps/verify-web` ([ADR-016](ADR-016-web-verification-and-manual-code.es.md)). |
| PostgreSQL | 19 | |
| Valkey | 9.2 | Servidor del protocolo Redis ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md)); licencia BSD. |
| RabbitMQ | 4.4 | |

Los `package.json` usan rangos con `^`; el *lockfile* (`pnpm-lock.yaml`) es la fuente de verdad de las versiones instaladas.

### 2. Módulos: ESM en todo el workspace

- Todos los paquetes declaran `"type": "module"`.
- Backend: `module` y `moduleResolution` en `nodenext`, con extensión `.js` en las importaciones relativas. Los paquetes que usan decoradores de NestJS, TypeORM o class-validator activan `experimentalDecorators` y `emitDecoratorMetadata`; `@core/domain` no los necesita.
- Frontends: `moduleResolution: bundler`, según su herramienta (Metro, Angular CLI, Vite).

### 3. Pruebas: Vitest

- **Vitest** en todo el workspace. Las pruebas unitarias son archivos `*.spec.ts` junto al código que prueban.
- Backend: dominio y *handlers* se prueban con *fakes* de los puertos, sin NestJS. El transformador por defecto de Vitest (oxc, en Vite 8) emite los metadatos de los decoradores a partir del tsconfig, así que las pruebas que usan la inyección de dependencias de NestJS o los DTO con class-validator no necesitan SWC ni configuración propia.
- `apps/admin-web`: el ejecutor de pruebas unitarias de Angular, que usa Vitest.
- `apps/mobile`: solo lógica pura (máquina de estados, políticas, cliente HTTP) sin renderizar componentes de React Native. Si más adelante hacen falta pruebas de componentes, se evaluará `jest-expo` para esa app.

### 4. Calidad estática

- **ESLint 10** con configuración plana en la raíz y **typescript-eslint** con reglas que usan la información de tipos. `apps/admin-web` añade `angular-eslint` y `apps/mobile`, la configuración de Expo.
- **Prettier** en la raíz, con la configuración ya existente.
- **dependency-cruiser** con las reglas de [ADR-009](ADR-009-backend-architecture.es.md) §8, en `pnpm lint:arch`.
- **Licencias de dependencias:** `pnpm check:licenses` lee `pnpm licenses list` y falla ante una licencia fuera de la lista permitida (MIT, ISC, Apache-2.0, BSD, 0BSD y similares) o desconocida. Las excepciones se declaran una a una en el script, con su motivo.

### 5. Contratos compartidos (`@gafete/contracts`)

- Los DTO de transporte de cada API llevan los decoradores de `@nestjs/swagger`.
- Cada API tiene un script (`openapi:emit`) que construye el documento OpenAPI sin escuchar en ningún puerto ni conectarse a la infraestructura, y lo escribe en `apps/<api>/openapi.json`. Esos archivos se versionan en git, para que generar los contratos no dependa de arrancar las API.
- `@gafete/contracts` genera sus tipos a partir de esos archivos con `openapi-typescript`. Contiene solo tipos, sin código de ejecución.

### 6. Configuración y logging

- Cada app valida su configuración al arrancar con `@nestjs/config` y una función `validate`, y falla de inmediato si falta una variable crítica (RNF-SEG-03).
- **pino** (`nestjs-pino`): JSON en producción, formato legible en desarrollo. Se redactan las cabeceras `authorization`, `cookie` y `set-cookie` y los campos de contraseñas, códigos de verificación y secretos. Cada petición lleva un `correlationId`, el mismo que devuelve `problem+json` ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md)).
- Cliente del protocolo Redis: `ioredis` (MIT, compatible con Valkey).

### 7. Entorno de desarrollo local

- `docker-compose.yml` en la raíz, **solo para desarrollo**: PostgreSQL, Valkey y RabbitMQ (con la consola de administración).
- Los puertos se publican solo en `127.0.0.1`. Las credenciales salen de un `.env` que no se versiona; se versiona `.env.example` sin secretos reales.
- Volúmenes con nombre y *healthchecks* para cada servicio.
- El servidor compatible con S3 del archivo de auditoría se añade al implementar su adaptador ([ADR-004](ADR-004-two-tier-async-audit.es.md)).

### 8. Integración y despliegue continuos

- Se dejan para las etapas finales; la plataforma la elige cada cliente.
- Todas las comprobaciones son scripts de la raíz (`build`, `typecheck`, `lint`, `lint:arch`, `test`, `check:licenses`), de modo que cualquier plataforma de CI las llame sin cambios.

## Alternativas descartadas

- **CommonJS en el backend:** NestJS 12 se publica como ESM; compilar a CommonJS obligaría a depender de `require(esm)` y a ir contra el framework.
- **TypeScript 7 ya:** rompería typescript-eslint y la compilación de Angular; usar dos versiones a la vez complicaría las *project references*.
- **Jest en el backend:** dos ejecutores de pruebas en el mismo workspace, y Jest tiene peor soporte de ESM.
- **oxlint:** más rápido, pero sin reglas con información de tipos ni los plugins de Angular y Expo que se necesitan.
- **`license-checker`:** recorre `node_modules` y no entiende bien la estructura aislada de pnpm; el comando de pnpm ya da la información.
- **Valkey GLIDE o `iovalkey` como cliente:** GLIDE trae un núcleo nativo y `iovalkey` aún no tiene versión 1.0; `ioredis` es maduro y habla el mismo protocolo.
- **Elegir ya la plataforma de CI:** depende de cada cliente.

## Consecuencias

- Todo el workspace comparte una versión de TypeScript, un sistema de módulos y un ejecutor de pruebas.
- Las importaciones relativas del backend llevan extensión `.js`, lo que sorprende al principio pero es lo que exige Node con ESM.
- El paso a TypeScript 7 queda pendiente de herramientas de terceros.
- Mientras no haya CI, las comprobaciones dependen de ejecutarlas en local antes de cada commit.
- Los comandos reales se documentan en `CLAUDE.md`.
