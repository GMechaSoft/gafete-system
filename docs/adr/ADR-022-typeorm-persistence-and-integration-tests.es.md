# ADR-022: Persistencia con TypeORM: unidad de trabajo, unicidad y pruebas de integración

> Versión en inglés: [ADR-022-typeorm-persistence-and-integration-tests.en.md](ADR-022-typeorm-persistence-and-integration-tests.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-06 · **Relacionado:** RF-11, CA-63, RNF-MNT-01, [ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md), [ADR-007](ADR-007-explicit-mapping-and-factories.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-017](ADR-017-workspace-tooling-baseline.es.md), [ADR-019](ADR-019-process-configuration-runtime-common.es.md), [ADR-021](ADR-021-collaborator-onboarding.es.md)

## Contexto

- El *handler* define la transacción con el puerto `UnitOfWork` ([ADR-009](ADR-009-backend-architecture.es.md) §6). Los repositorios deben participar en ella sin recibirla como argumento: los puertos del dominio no conocen TypeORM.
- `persistence-typeorm-base` no conoce ningún *driver*. Lo propio de cada motor va en `persistence-typeorm-<motor>` ([ADR-009](ADR-009-backend-architecture.es.md) §4).
- El esquema solo cambia con migraciones revisadas ([ADR-003](ADR-003-redis-tokens-postgresql-master-data.es.md), [ADR-019](ADR-019-process-configuration-runtime-common.es.md) §4), pero nada comprobaba que coincidieran con las entidades.
- No había pruebas contra una base de datos real.

## Decisión

### 1. Unidad de trabajo

- `TypeOrmUnitOfWork` abre la transacción con `DataSource.transaction` y guarda su `EntityManager` en un `AsyncLocalStorage`. Los repositorios lo leen en `unitOfWork.entityManager`.
- Confirma cuando el trabajo termina bien y revierte cuando falla. Un `run` anidado se une a la transacción exterior. Fuera de `run` se usa el *manager* del *data source*, sin transacción.
- Se usa el aislamiento por defecto del motor (`READ COMMITTED` en PostgreSQL).

### 2. Unicidad y restricciones

- La unicidad la deciden restricciones `UNIQUE` de la base de datos, no consultas previas.
- Cada restricción tiene nombre explícito: `pk_<tabla>`, `uq_<tabla>_<columna>`, `ck_<tabla>_<regla>`.
- Cada motor aporta un `UniqueViolationReader` que extrae el nombre de la restricción violada. En PostgreSQL es `readPostgresUniqueViolation` (SQLSTATE `23505`). El repositorio traduce ese nombre a un `ConflictError` con el código del dominio y deja pasar cualquier otro error.
- Los valores que se comparan sin distinguir mayúsculas se guardan normalizados ([ADR-021](ADR-021-collaborator-onboarding.es.md) §1). Así basta una restricción `UNIQUE` normal en cualquier motor, sin índices por expresión.
- Los instantes se guardan como `timestamp with time zone` (SQL estándar), nunca sin zona.

### 3. Migraciones y pruebas de integración

- Cada migración se genera a partir de las entidades con el *schema builder* de TypeORM, se revisa y se añade a `POSTGRES_MIGRATIONS`. TypeORM las ordena por la marca de tiempo de 13 dígitos con que termina su `name`.
- `pnpm test:integration` ejecuta los `*.integration.spec.ts` contra el PostgreSQL de `docker-compose.yml`. Lee el `.env` de la raíz y, por cada archivo de pruebas, crea una base desechable, le aplica las migraciones y la borra al terminar. `pnpm test` las excluye, así que no necesita Docker.
- Una prueba falla si, tras aplicar las migraciones, el *schema builder* todavía encuentra diferencias con las entidades. Otra revierte todas las migraciones y las vuelve a aplicar.
- Las pruebas del paquete de cada motor ejercitan los repositorios de la base y construyen los agregados que guardan. Por eso solo sus archivos `*.spec.ts` pueden importar `@core/domain`, declarado como `devDependency`. La regla `layer-boundary:persistence-typeorm-postgres:tests` de dependency-cruiser lo permite, y el código de producción sigue sin poder importarlo.
- Los dobles y ayudantes de prueba de cada paquete viven en `src/testing/`, fuera de la compilación.

## Alternativas descartadas

- **Pasar el `EntityManager` a cada método del repositorio:** llevaría TypeORM a los puertos del dominio.
- **Testcontainers:** añade una cadena de dependencias grande, con un módulo nativo opcional, para lo que ya ofrece `docker-compose.yml`.
- **`synchronize` en las pruebas:** las migraciones quedarían sin probar.
- **SQLite o `pg-mem` en las pruebas:** no reproducen los tipos ni las restricciones de PostgreSQL.

## Consecuencias

- Las pruebas de integración necesitan Docker y el `.env` de la raíz. Mientras no haya integración continua ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §8), se ejecutan en local antes de un *commit* que toque la persistencia.
- Un cambio de entidad sin su migración hace fallar `pnpm test:integration`.
- Cada archivo de pruebas tiene su propia base, así que los archivos se pueden ejecutar en paralelo.
