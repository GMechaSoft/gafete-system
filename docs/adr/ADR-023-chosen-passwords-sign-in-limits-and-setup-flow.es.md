# ADR-023: Contraseñas elegidas, límite de intentos de inicio de sesión y flujo del asistente del primer Administrador

> Versión en inglés: [ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-28 · **Relacionado:** RF-10, RF-11, RF-12, CA-04, CA-28, CA-34, CA-35, CA-36, RNF-SEG-03, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md), [ADR-012](ADR-012-initial-access-provisioning-port.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-014](ADR-014-admin-setup-and-recovery-code.es.md), [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md), [ADR-022](ADR-022-typeorm-persistence-and-integration-tests.es.md)

## Contexto

- CA-28 cita una política de contraseñas que ningún documento definía. El primer Administrador elige la suya en el asistente, y los demás usuarios la eligen al cambiar la generada.
- Solo la verificación de códigos tenía límite de intentos ([ADR-016](ADR-016-web-verification-and-manual-code.es.md)); el inicio de sesión, no.
- [ADR-014](ADR-014-admin-setup-and-recovery-code.es.md) decide quién puede usar el asistente, pero no cómo se reparten sus pasos: registrar una llave necesita un *challenge* del servidor antes de crear la cuenta.

## Decisión

### 1. Contraseñas elegidas por el usuario

- Entre **12 y 128 caracteres**, contados en puntos de código tras normalizar a NFKC, la forma que se hashea ([ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md) §1). No se recortan espacios.
- Sin reglas de composición (mayúsculas, dígitos, símbolos).
- Se rechazan las **contraseñas comunes**, sin distinguir mayúsculas, con el código `COMMON_PASSWORD`. La lista va dentro de `@adapters/security`, detrás del puerto `CommonPasswordChecker`: las de 12 o más caracteres entre las 100.000 más usadas según el NCSC, publicadas por SecLists (licencia MIT). La contraseña nunca sale del proceso.
- No se aplica a las contraseñas generadas ([ADR-012](ADR-012-initial-access-provisioning-port.es.md)).

### 2. Límite de intentos de inicio de sesión

- Los fallos se cuentan **por cuenta y por IP** en Valkey. Al superar el límite, cada nuevo fallo alarga la espera, y mientras dura se responde `429` con `Retry-After`.
- **Nunca hay bloqueo permanente:** si lo hubiera, cualquiera podría dejar fuera a otra persona fallando a propósito.
- La respuesta es la misma exista o no el usuario (CA-04).
- Se aplica al portal y a la app. Los valores son configurables y se fijan al implementar el inicio de sesión. No cubre el código de servidor, cuyo límite sigue pendiente ([ADR-014](ADR-014-admin-setup-and-recovery-code.es.md) §7).

### 3. Flujo del asistente

| Paso | Ruta de la API administrativa | Qué hace |
| --- | --- | --- |
| Disponibilidad | `GET /setup/status` | Indica si hay código de servidor y no existe ningún Administrador |
| 1 | `POST /setup/first-administrator/passkey-options` | Comprueba el código y los datos, y devuelve las opciones de WebAuthn y un `registrationId`. No crea ninguna cuenta |
| 2 | `POST /setup/first-administrator` | Recibe de nuevo los datos y la respuesta del navegador, verifica la llave y crea el Administrador habilitado |

- El *challenge* se guarda en Valkey durante 5 minutos, ligado al nombre de usuario, y se consume con `GETDEL`. La contraseña no se guarda entre los dos pasos: el navegador la envía otra vez.
- **Concurrencia:** el paso 2 inserta la única fila de la tabla `installation` en la misma transacción que crea la cuenta. La clave primaria serializa los envíos simultáneos: solo uno confirma.
- El asistente no abre sesión: al terminar, el Administrador inicia sesión de la forma normal.

| Situación | Respuesta |
| --- | --- |
| Sin código de servidor configurado | `404` `SETUP_UNAVAILABLE` |
| Ya existe un Administrador, u otro asistente terminó antes | `409` `SETUP_ALREADY_COMPLETED` |
| Código de servidor incorrecto | `403` `SERVER_CODE_REJECTED` |
| Registro de llave desconocido, caducado, usado o de otro usuario | `422` `PASSKEY_REGISTRATION_EXPIRED` |
| Respuesta de la llave no verificable | `422` `PASSKEY_REGISTRATION_REJECTED` |

### 4. Configuración

- `ADMIN_WEB_ORIGIN`: origen de la interfaz web; su dominio es el RP ID ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md) §5). `SERVER_CODE`: código de servidor, opcional.
- `TRUSTED_PROXY_HOPS`: cuántos *proxies* inversos hay delante de la API, para obtener la IP del cliente. Por defecto es 0 y se ignora `X-Forwarded-For`, para que nadie pueda falsificarla.
- `TIME_ZONE`: zona horaria del despliegue (`Clock.timeZone`). Por defecto, `UTC`.
- Las migraciones se aplican con `pnpm db:migrate`, un paso explícito del despliegue; ningún proceso migra al arrancar.

## Alternativas descartadas

- **Reglas de composición:** empujan a patrones previsibles y no frenan las contraseñas comunes.
- **Consultar un servicio externo de contraseñas filtradas:** la API administrativa vive en una red interna, y añadiría una dependencia externa al alta.
- **Bloquear la cuenta tras varios fallos:** permite denegar el acceso a otra persona.
- **Guardar los datos del asistente en el servidor entre pasos:** dejaría un hash de contraseña en Valkey sin necesidad.
- **Contar Administradores antes de insertar:** dos envíos simultáneos pasarían ambos la comprobación.

## Consecuencias

- La lista de contraseñas comunes se actualiza a mano, con una versión nueva del software.
- Si la persona tarda más de 5 minutos en registrar la llave, repite el paso 1.
- Si el paso 2 falla después de registrar la llave, en el dispositivo queda una llave que el servidor no conoce. Es inofensiva y se puede borrar.
- Detrás de nginx hay que definir `TRUSTED_PROXY_HOPS=1`; si no, la auditoría y los límites verán la IP del *proxy*.
