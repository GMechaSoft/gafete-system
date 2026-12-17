# ADR-021: Alta de colaborador: datos, credencial inicial y autorización en la capa de aplicación

> Versión en inglés: [ADR-021-collaborator-onboarding.en.md](ADR-021-collaborator-onboarding.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-06 · **Relacionado:** RF-07, RF-10, RF-11, CA-19, CA-20, CA-21, CA-28, CA-31, CA-63, RNF-SEG-03, RNF-PRI-01, [ADR-006](ADR-006-domain-validation-sdk.es.md), [ADR-007](ADR-007-explicit-mapping-and-factories.es.md), [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-010](ADR-010-identifiers-and-qr-tokens.es.md), [ADR-012](ADR-012-initial-access-provisioning-port.es.md), [ADR-015](ADR-015-admin-web-session.es.md), [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md), [ADR-022](ADR-022-typeorm-persistence-and-integration-tests.es.md)

## Contexto

- RF-11 pide el alta con correo corporativo obligatorio y contraseña inicial aleatoria, pero no fijaba los demás datos del colaborador ni qué es el «usuario» con el que inicia sesión en la app (RF-10).
- El gafete y la ficha muestran «foto, nombre, apellido y datos mínimos» (RF-04, RF-06). Ningún ADR decide dónde se guarda la foto ni cómo se sube.
- Solo un Administrador o Recursos Humanos – Gestión puede dar de alta (CA-19, CA-20). La autenticación administrativa ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-015](ADR-015-admin-web-session.es.md)) aún no existe. Además, algunos permisos dependen del objeto de la acción («Recursos Humanos nunca habilita Administradores»), y un *guard* HTTP no lo ve.
- Node 26 incluye `crypto.randomUUIDv7()` y `Temporal`.

## Decisión

### 1. Datos del colaborador

Todos los campos son obligatorios (respuesta del responsable de producto, 2026-12-06):

| Campo | Reglas | Se guarda |
| --- | --- | --- |
| Nombre de usuario | Lo define Recursos Humanos; independiente del correo. 3–32 caracteres: letras ASCII y dígitos, separados opcionalmente por un solo `.`, `-` o `_`. | En minúsculas |
| Nombres | 1–100 caracteres. | Tal cual, normalizado |
| Apellidos | 1–100 caracteres. | Tal cual, normalizado |
| Correo corporativo | Hasta 254 caracteres, con forma `local@dominio.tld`. El borde HTTP aplicará además un validador de correo completo. | En minúsculas |
| Número de empleado | 1–32 caracteres: letras ASCII y dígitos, separados opcionalmente por un solo guion. | En mayúsculas |
| Cargo | 1–100 caracteres. | Tal cual, normalizado |

- **Normalización:** Unicode NFC, sin espacios al inicio ni al final y con cada secuencia de espacios reducida a uno. Las longitudes se cuentan en puntos de código, como `varchar(n)` en PostgreSQL. Un campo vacío produce un solo error (`NOT_BLANK`), no también los de longitud y formato.
- **Únicos:** el nombre de usuario, el correo y el número de empleado. Como se guardan en un solo caso, la unicidad no distingue mayúsculas (CA-63).
- **Estado:** `ACTIVE` al darse de alta; después, `SUSPENDED` o `RETIRED` (RF-07).
- Los límites y formatos son constantes del dominio (`CollaboratorLimits`, `CollaboratorFormats`) que `@core/application` reexporta para los DTO de la API ([ADR-006](ADR-006-domain-validation-sdk.es.md), [ADR-009](ADR-009-backend-architecture.es.md) §5).
- **La foto queda fuera de este ADR.** Su almacenamiento, formatos y carga se deciden en un ADR propio, antes del caso de uso de verificación, que la necesita.

### 2. Credencial

- El agregado `Collaborator` guarda su credencial: un `PasswordCredential` con el hash ([ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md)), la marca «debe cambiarla» y la caducidad. `PasswordCredential` vive en `sdk/` del dominio porque las cuentas administrativas siguen las mismas reglas (RF-11).
- Una contraseña generada caduca al empezar el día siguiente al de su emisión, en la zona horaria del despliegue (`Clock.timeZone`): vale mientras `ahora < caducidad`. El cálculo usa `Temporal`, que resuelve los días de 23 o 25 horas y los que no empiezan a las 00:00 por un cambio de horario.

### 3. Identificadores

La aplicación genera el UUIDv7 con `crypto.randomUUIDv7()` de Node, detrás del puerto `IdGenerator`, antes de guardar o publicar. El agregado nace con su id ([ADR-010](ADR-010-identifiers-and-qr-tokens.es.md) §1).

### 4. Autorización en la capa de aplicación

- Cada comando administrativo lleva su actor (`AdministrativeActor`: id del usuario y rol). La capa HTTP lo construye a partir de la sesión del servidor ([ADR-015](ADR-015-admin-web-session.es.md)), nunca a partir del cuerpo de la petición.
- La tabla de permisos de RF-11 vive en el dominio (`AdministrativeRoles`, `AdministrativePermissions`, `hasPermission`). Cada *handler* la consulta antes de cualquier efecto con `assertAdministrativePermission`, que lanza `ForbiddenError` (`403`, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md)). Un rol que no está en la tabla no tiene ningún permiso.
- La capa HTTP solo autentica (`401`). Las reglas que dependen del objeto de la acción las deciden la aplicación y el dominio.
- Roles, permisos y actor están en `src/authorization/` del dominio y de la aplicación, fuera de las carpetas de funcionalidad, porque los usan todas las funcionalidades administrativas ([ADR-009](ADR-009-backend-architecture.es.md) §8). Por el mismo motivo, el puerto `AuditPublisher` pasa a `src/sdk/ports/` de la aplicación, junto a `UnitOfWork`.

### 5. Flujo del alta (`OnboardCollaboratorHandler`)

1. Comprobar el permiso `ONBOARD_COLLABORATOR`.
2. Pedir el acceso inicial (`InitialAccessProvisioner.issue()`, [ADR-012](ADR-012-initial-access-provisioning-port.es.md)): la contraseña temporal y su hash. Se hace antes de abrir la transacción porque el hash tarda decenas de milisegundos.
3. `Collaborator.create()` normaliza y valida todos los campos y lanza un `DomainValidationError` con todos los errores (CA-21).
4. Guardar dentro de `UnitOfWork.run`. La unicidad la decide la base de datos ([ADR-022](ADR-022-typeorm-persistence-and-integration-tests.es.md) §2), que la traduce a `ConflictError` (`409`) con el dato repetido (`COLLABORATOR_USERNAME_TAKEN`, `COLLABORATOR_CORPORATE_EMAIL_TAKEN`, `COLLABORATOR_EMPLOYEE_NUMBER_TAKEN`).
5. Tras el *commit*, publicar `COLLABORATOR_ONBOARDED` con su `event_id`, el id del colaborador y el id del actor. Nunca la contraseña (CA-19).
6. Devolver el id, el nombre de usuario y la contraseña temporal, que solo se muestra esta vez.

### 6. Sin endpoint hasta la autenticación administrativa

Ahora llegan el caso de uso, su persistencia y sus pruebas. El endpoint de `apps/admin-api` llega con la autenticación administrativa ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-015](ADR-015-admin-web-session.es.md)). Así no existe ninguna ruta administrativa sin autenticar, ni siquiera en desarrollo.

## Alternativas descartadas

- **Correo corporativo como nombre de usuario:** cambiar el correo cambiaría también el usuario con el que el colaborador inicia sesión.
- **Número de empleado como nombre de usuario:** es un dato administrativo de la empresa, no una credencial elegida para iniciar sesión.
- **UUIDv7 generado por PostgreSQL al guardar:** el agregado existiría sin id hasta el `INSERT`, del que dependerían el evento de auditoría y la respuesta.
- **Autorización solo con *guards* HTTP:** no ven el objeto de la acción, y los *handlers* quedarían sin protección si otra entrada los despachara.
- **Comprobar la unicidad con una consulta antes de insertar:** dos altas simultáneas pasarían las dos la comprobación.

## Consecuencias

- El alta se prueba de punta a punta con dobles de los puertos y contra PostgreSQL, pero todavía no se puede invocar desde la web.
- Las reglas de los datos del colaborador están en un solo lugar, y los DTO de la API las reutilizarán.
- La tabla de permisos crece con cada caso de uso administrativo.
- El hash se calcula antes de validar, así que un alta inválida gasta un cálculo Argon2id. Es aceptable en una API interna con pocas altas.
