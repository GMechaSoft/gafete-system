# Proyectos de referencia: qué migrar a gafete-system

> Versión en inglés: [reference-projects.en.md](reference-projects.en.md)

**Tipo:** Discusión técnica · **Fecha:** 2026-12-04

gafete-system es un laboratorio. Este documento revisa dos proyectos previos para decidir qué patrones se trasladan a NestJS, cuáles se adaptan y cuáles se descartan. Las decisiones concretas quedan en los ADR propuestos [ADR-006](../adr/ADR-006-domain-validation-sdk.es.md) a [ADR-010](../adr/ADR-010-identifiers-and-qr-tokens.es.md).

## Proyectos revisados

| Proyecto | Stack | Lo que aporta |
| --- | --- | --- |
| **finance-app** | .NET 8, ASP.NET Core, MediatR, FluentValidation, AutoMapper, EF Core + Dapper, xUnit + NetArchTest | Arquitectura madura: SDK de validaciones de dominio, capa de mapeo explícita, jerarquía de excepciones, separación `Sdk/` (código reutilizable) vs. código de negocio, pruebas de arquitectura. |
| **learning-node-netjs-typeorm** (`tareas-webapi`, `tareas-mobileui`) | NestJS 12, TypeORM 1.x, class-validator, Jest 30, oxlint, TypeScript 6; Expo + Vitest | La misma intención (hexagonal + CQRS + DDD) ya trasladada a NestJS, en versión inicial: sirve como base de convenciones y para identificar huecos. |

## Comparación por patrón

| # | Patrón | finance-app (.NET) | tareas-webapi (NestJS) | Propuesta para gafete-system | ADR |
| --- | --- | --- | --- | --- | --- |
| 1 | **Validación de dominio** | `ValidationSet` acumula errores con reglas fluidas (`AddIsNotEmptyOrWhiteSpaceValidation`, `AddLengthBetweenValidation`, `AddBetweenValidation`, `AddIsDefinedValidation`, `IfChanged`) y lanza `ValidationSetException` (→ 400). Mensajes desde `.resx`. | El constructor lanza `new Error('…')` con el primer error. Sin filtro global: termina en `500`. | Portar `ValidationSet` a TypeScript: acumula errores, cada error con **código + parámetros** (no texto formateado) para traducir en el borde. | [006](../adr/ADR-006-domain-validation-sdk.es.md) |
| 2 | **Validación de aplicación / borde** | FluentValidation con *RuleSets* (`PARA_CREAR`, `PARA_MODIFICAR`…) que leen los límites desde constantes del modelo (`Usuario.NombreLongitudMaxima`). | DTOs con class-validator + `ValidationPipe({ whitelist: true, transform: true })`. Límites repetidos a mano. | class-validator en el borde, con límites importados de las constantes del dominio (una sola fuente). En lugar de RuleSets, un DTO por caso de uso (`PickType` / `PartialType`). Añadir `forbidNonWhitelisted` y normalización `trim`. | [006](../adr/ADR-006-domain-validation-sdk.es.md) |
| 3 | **Construcción del modelo** | Dos constructores: *crear* normaliza y valida; *rehidratar* asigna sin validar y solo lo usan los mapeadores. `Actualizar(...)` valida todo antes de asignar nada. | `crear()` / `reconstruir()` pasan por el mismo constructor, que valida. Una fila antigua que no cumpla una regla nueva rompe las lecturas. | `create()` valida; `reconstitute()` confía en la persistencia; las mutaciones validan todo y luego asignan (el agregado nunca queda a medias). | [007](../adr/ADR-007-explicit-mapping-and-factories.es.md) |
| 4 | **Mapeo de persistencia** | `IEntityMapper<TModel, TEntity>` sin estado, uno por modelo, compartido entre EF y Dapper. Entidades POCO separadas de los modelos. | Mapeo en línea dentro del repositorio: `Tarea.reconstruir(...)` repetido cuatro veces. | Interfaz `PersistenceMapper<TDomain, TRecord>` en `@adapters/persistence-common` y un mapeador por agregado y almacén en cada adaptador (TypeORM, Redis). | [007](../adr/ADR-007-explicit-mapping-and-factories.es.md) |
| 5 | **Contrato HTTP** | Handlers devuelven DTOs mapeados (AutoMapper). | El controlador devuelve la entidad de dominio `Tarea`: el dominio es el contrato HTTP. | DTOs de respuesta explícitos en `apps/*/src/http`. Nunca serializar agregados ni entidades ORM. Sin librería de auto-mapeo. | [007](../adr/ADR-007-explicit-mapping-and-factories.es.md) |
| 6 | **Errores** | `AppException` base; `NotFoundException` 404, `ConflictException` 409, `UnauthorizedException` 401, validación 400, mediante `ExceptionMiddleware`. Mismo mensaje para cualquier fallo de login. | La aplicación lanza `NotFoundException` de `@nestjs/common` (acopla aplicación a HTTP). Errores genéricos → 500. | Excepciones de dominio/aplicación sin framework + un `ExceptionFilter` global que las traduce a HTTP. Respuesta uniforme para token inválido/expirado/consumido y colaborador inactivo (sin oráculo). | [008](../adr/ADR-008-error-taxonomy-and-http-mapping.es.md) |
| 7 | **CQRS** | MediatR, rebanadas verticales `Features/<Feature>/` (Command, Handler, Dto, MapProfile, ValidationRules). | "CQRS" solo por carpetas: handlers `@Injectable` inyectados directamente en el controlador, sin bus. | `@nestjs/cqrs` (exigido por RNF-ARC-02) con rebanadas verticales por caso de uso dentro de cada módulo. | — (RNF-ARC-02) |
| 8 | **Código reutilizable** | Carpeta `Sdk/` por capa (`Finance.<Capa>.Sdk.*`) para todo lo que no conoce el negocio; el resto queda fuera. | No existe; solo `shared/guards`. | Carpeta `sdk/` dentro de cada paquete de capa (validación y errores en `@core/domain`, errores de aplicación en `@core/application`); los mapeadores y el filtro de errores viven en sus paquetes adaptadores. | [009](../adr/ADR-009-backend-architecture.es.md) |
| 9 | **Fronteras entre capas** | Verificadas por pruebas (`ArchitectureTests` con NetArchTest, lista permitida como fuente de verdad). | Solo documentadas en `coding-standards.md`. | Reglas de `dependency-cruiser` en `pnpm lint:arch` (el dominio no importa `@nestjs/*`, `typeorm`, clientes de Redis/RabbitMQ; `http` no importa `@core/domain`), más aislamiento físico con paquetes pnpm y project references. | [009](../adr/ADR-009-backend-architecture.es.md) |
| 10 | **Identificadores** | `Guid` asignado por la persistencia; UUIDv7 en PostgreSQL (ordenado por tiempo, buen índice). | `serial` entero: enumerable y revela volumen. | UUIDv7 para entidades. El código de verificación **no** es un UUID: valor aleatorio (CSPRNG) en el formato que configure cada empresa, y en Redis se guarda solo su HMAC ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.es.md)). | [010](../adr/ADR-010-identifiers-and-qr-tokens.es.md) |
| 11 | **Configuración** | `ConfigurationException` si faltan claves al arrancar (aunque la forma de `appsettings` quedó desalineada). | `@nestjs/config` sin esquema. | Un esquema por proceso y por adaptador, validados juntos al arrancar con `@adapters/runtime-common`; fallo inmediato que nombra las variables, nunca sus valores (RNF-SEG-03). | [ADR-019](../adr/ADR-019-process-configuration-runtime-common.es.md) (RNF-SEG-03) |
| 12 | **Esquema de BD** | Migraciones por proveedor; prueba que falla si falta la migración. | `synchronize: true`. | Migraciones de TypeORM desde el primer día; `synchronize` prohibido fuera de pruebas. | — |
| 13 | **Clientes (móvil y web)** | `finance-app-ui`: Angular 22, `features/` + `services/`, Vitest, Dockerfile con nginx que hace de *proxy* de `/api/`. | `tareas-mobileui`: Expo Router, capas `components` → `hooks` → `api` → `types`, Vitest. | Móvil: misma organización que `tareas-mobileui`; la máquina de estados del colaborador vive en `hooks/` y se prueba sin UI. Web administrativa: base de `finance-app-ui`. | [012](../adr/ADR-011-angular-admin-web.es.md) |
| 14 | **Documentación** | ADR por archivo (`docs/adr/NNNN-*.md`), `BITACORA.md`, historias con criterios *Dado/Cuando/Entonces*. | Carpeta por historia (`index`, `historia`, `refinamiento`, `dev-record`, `cambios`). | ADR por archivo y carpeta por historia (ya aplicado). Bitácora cuando empiece el desarrollo. | — |

## Lo que no se migra

- **Registro por atributos y convención de nombres** (`[Service]`, `[Repository]`, `I{ClassName}`) de finance-app: los errores aparecen en tiempo de ejecución. En NestJS los *providers* se declaran explícitamente en cada módulo.
- **AutoMapper:** finance-app tuvo que actualizarlo por una CVE (ADR-0006 de ese proyecto) y su configuración (`ConstructUsing` + `ForAllMembers(Ignore)`) existe solo para evitar que escriba sobre setters privados. Mapeadores explícitos son más simples en TypeScript.
- **Proveedores de BD intercambiables** (MSSQL / PostgreSQL / InMemory / Dapper): aquí PostgreSQL es una decisión fija (ADR-003); para pruebas se usan *fakes* de los puertos y PostgreSQL real en contenedor.
- **Lógica de dominio en servicios de dominio que hacen `SaveChanges`:** en gafete-system la unidad de trabajo la coordina el *handler* de aplicación (overview §1).

## Matices específicos de gafete-system

Estos no existen en ninguno de los dos proyectos y deben diseñarse desde cero:

- **Dos almacenes por caso de uso:** emitir un token toca PostgreSQL (estado del colaborador) y Redis; verificar toca Redis (consumo atómico) y PostgreSQL (ficha). Los *handlers* deben depender de puertos separados (`CollaboratorRepository`, `BadgeTokenStore`).
- **Auditoría por eventos:** `EventBus` de `@nestjs/cqrs` para eventos de dominio internos, y un puerto `AuditPublisher` hacia RabbitMQ. Riesgo a decidir: publicar después del commit sin *outbox* puede perder eventos si el broker falla (aceptable en esta fase según ADR-004; anotarlo).
- **Reloj inyectable:** TTL, rotación y ventana de 5 min dependen del tiempo; finance-app ya tiene `IDateTimeProvider`. Portarlo como puerto `Clock` en el núcleo compartido.
