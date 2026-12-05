# ADR-007: Mapeadores explícitos y fábricas `create` / `reconstitute`

> Versión en inglés: [ADR-007-explicit-mapping-and-factories.en.md](ADR-007-explicit-mapping-and-factories.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** RNF-ARC-01, [overview §2](../architecture/overview.es.md), [reference-projects](../architecture/reference-projects.es.md) #3–5

## Contexto

- finance-app separa entidades de persistencia y modelos; un `IEntityMapper<TModel, TEntity>` sin estado por modelo convierte en ambos sentidos. El modelo tiene un constructor *crear* (normaliza y valida) y uno *rehidratar* (no valida, solo para mapeadores). Usa AutoMapper para comandos/DTOs, con configuración defensiva.
- tareas-webapi tiene `crear()` / `reconstruir()`, pero ambos validan, el mapeo está en línea y repetido dentro del repositorio, y el controlador devuelve la entidad de dominio como respuesta HTTP, con todos sus campos, incluidos los que no deberían salir del servidor. Esta decisión evita ese patrón.

## Decisión

1. **Agregados:** constructor privado; `static create(...)` normaliza y valida (ADR-006); `static reconstitute(...)` asigna sin validar y solo lo llaman mapeadores de infraestructura. Las mutaciones (`suspend()`, `issueBadgeToken()`…) validan todo antes de cambiar estado.
2. **Persistencia:** interfaz `PersistenceMapper<TDomain, TRecord>` (`toDomain`, `toPersistence`) en el paquete `@adapters/persistence-common` ([ADR-009](ADR-009-backend-architecture.es.md)), sin dependencias y común a todo tipo de almacén, sea SQL o no; ahí viven también las utilidades compartidas, como las pruebas de ida y vuelta de los mapeadores. `TRecord` es la representación que guarda cada almacén: una entidad TypeORM en `persistence-typeorm-base` o el valor serializado en `token-store-redis`. Un mapeador por agregado y por almacén, sin estado, dentro del paquete del adaptador que lo usa. Los repositorios y almacenes lo usan; no mapean en línea.
3. **API:** DTOs de respuesta y funciones de presentación explícitas en `apps/*/src/http` ([ADR-009](ADR-009-backend-architecture.es.md)). Ni agregados ni entidades ORM se serializan.
4. **Aplicación:** los *handlers* reciben comandos/consultas planos y devuelven DTOs de aplicación; el mapeo comando → dominio es código explícito en el *handler* o en una fábrica.
   - **Dominio → DTO:** un mapeador explícito de la aplicación por caso de uso o vista (p. ej. `AdminUserDtoMapper.toDto(user)`) copia **solo** lo que la consulta necesita. Un `AdminUserDto` lleva id, nombre, correo, rol y estado, pero nunca el hash de la contraseña, las llaves de acceso, las marcas internas ni las sesiones.
   - La capa HTTP convierte ese DTO en su DTO de respuesta y nunca ve el agregado ([ADR-009](ADR-009-backend-architecture.es.md) §5). Ninguna respuesta se obtiene serializando un objeto de dominio.

   ```text
   Agregado de dominio ──AdminUserDtoMapper──▶ AdminUserDto (aplicación) ──presentador HTTP──▶ AdminUserResponse (JSON)
   ```
5. **Sin librería de auto-mapeo** (AutoMapper, `class-transformer` sobre entidades de dominio).

## Consecuencias

- Más código de mapeo escrito a mano, pero trivial de leer y de probar, y el compilador detecta campos olvidados.
- Cambiar una regla de dominio no rompe la lectura de datos históricos (`reconstitute` no valida). La contracara: datos corruptos en BD entran al dominio sin aviso; se mitiga con restricciones de BD y pruebas de mapeadores.
- El contrato HTTP queda desacoplado del modelo: renombrar un campo del dominio no rompe la app móvil.
- Los datos sensibles no se exponen por descuido: un campo nuevo del agregado no aparece en ninguna respuesta hasta que alguien lo añade a propósito a un DTO.
