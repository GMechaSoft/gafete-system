# ADR-024: API de inicio de sesión y sesión de la interfaz web administrativa

> Versión en inglés: [ADR-024-admin-sign-in-and-session-api.en.md](ADR-024-admin-sign-in-and-session-api.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-28 · **Relacionado:** RF-11, RF-12, CA-04, CA-31, CA-32, CA-33, CA-37, CA-55, CA-56, [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md), [ADR-012](ADR-012-initial-access-provisioning-port.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-015](ADR-015-admin-web-session.es.md), [ADR-021](ADR-021-collaborator-onboarding.es.md), [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md)

## Contexto

[ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md) y [ADR-015](ADR-015-admin-web-session.es.md) deciden los dos factores y la sesión, y [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md) §2, el límite de intentos. Faltaba concretar los pasos, qué pasa en el primer ingreso, los valores del límite y cómo se protege cada ruta.

## Decisión

### 1. Inicio de sesión en dos pasos

| Paso | Ruta | Qué hace |
| --- | --- | --- |
| 1 | `POST /sign-in` | Comprueba usuario y contraseña. Devuelve un `signInToken`, las opciones de WebAuthn, si la llave se verifica o se registra (`passkeyAction`) y si hay que cambiar la contraseña (`mustChangePassword`) |
| 2 | `POST /sign-in/passkey` | Recibe el `signInToken`, la respuesta de la llave y, si se pidió, `newPassword`. Abre la sesión y entrega las cookies |

- **No hay sesión hasta terminar el paso 2.** Quien no tiene llave la registra en ese paso, y quien entra con una contraseña generada la cambia en él. Así no existe una sesión a medias que haya que limitar.
- El `signInToken` demuestra que la contraseña era correcta: son 32 bytes aleatorios, de un solo uso y con 5 minutos de vida. En Valkey solo está su hash.
- El paso 2 bloquea la fila de la cuenta y repite las comprobaciones. Si entretanto se deshabilitó la cuenta, cambió su contraseña o cambió si tiene llaves, responde `SIGN_IN_EXPIRED`. **Todo caso de uso que cambie esos datos debe bloquear antes la misma fila** (`findByIdForUpdate`).
- La contraseña nueva cumple la política de [ADR-023](ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md) §1 y no puede ser la generada. Si no cumple la política, se corrige sin repetir el paso 1. Cambiarla cierra las demás sesiones de la cuenta.
- Usuario inexistente, contraseña incorrecta o caducada, campos en blanco y cuenta no habilitada responden lo mismo: `401` `INVALID_CREDENTIALS`. Para una cuenta inexistente se verifica un hash de relleno, de modo que el tiempo de respuesta tampoco la delata.

### 2. Sesión

| Ruta | Qué hace |
| --- | --- |
| `GET /session` | Usuario y rol de la sesión |
| `DELETE /session` · `DELETE /session/all` | Cierra esta sesión · cierra todas las del usuario |
| `POST /session/reauthentication/passkey-options` · `POST /session/reauthentication` | Vuelve a pedir la llave antes de una acción sensible |
| `POST /session/passkeys/passkey-options` · `POST /session/passkeys` | Registra otra llave |

- **Toda ruta exige sesión salvo las marcadas con `@AllowAnonymous()`:** olvidar un decorador nunca expone una ruta. Una prueba recorre el contrato y falla si aparece una ruta abierta que no esté en su lista.
- Revocar una sesión borra su fila. La cuenta se lee en cada petición, así que deshabilitarla o cambiar su rol surte efecto de inmediato.
- El máximo de 30 días se aplica a todas las sesiones. Con «Mantener sesión activa» no hay límite de inactividad.
- **Registrar otra llave es una acción sensible.** Si no lo fuera, una cookie robada permitiría registrar una llave propia y, con ella, superar la reautenticación.
- Los *handlers* de acciones sensibles llaman a `RecentPasskeyGate` junto a la comprobación de permisos ([ADR-021](ADR-021-collaborator-onboarding.es.md) §4).
- El token XSRF se deriva de la sesión con HMAC. No se guarda, y una cookie `XSRF-TOKEN` plantada por un tercero no sirve.

### 3. Límite de intentos

| Variable | Por defecto | Significado |
| --- | --- | --- |
| `SIGN_IN_MAX_ACCOUNT_FAILURES` | 5 | Fallos seguidos de una cuenta antes de tener que esperar |
| `SIGN_IN_MAX_IP_FAILURES` | 20 | Lo mismo para una dirección, que puede compartir una oficina entera |
| `SIGN_IN_FIRST_WAIT_SECONDS` | 30 | Primera espera; se duplica con cada fallo posterior |
| `SIGN_IN_MAX_WAIT_SECONDS` | 900 | Espera máxima |

- El intento se cuenta como fallido **antes** de comprobar la contraseña, con un script atómico, y se descuenta si era correcta. Así, muchos intentos simultáneos no pasan antes de que se cuente el primero.
- Un intento durante la espera se rechaza sin comprobar la contraseña y no la alarga.
- Acertar la contraseña borra los fallos de la cuenta, pero a la dirección solo le descuenta ese intento: tener una cuenta propia no borra los fallos contra otras.
- Los fallos se olvidan tras cuatro veces la espera máxima (1 hora) sin intentos. Las direcciones IPv6 se agrupan por red /64. El nombre de usuario se guarda como hash, porque a veces se escribe ahí la contraseña.

### 4. Respuestas

| Situación | Respuesta |
| --- | --- |
| Paso 1 rechazado, por cualquier motivo | `401` `INVALID_CREDENTIALS` |
| Hay que esperar | `429` `SIGN_IN_ATTEMPTS_EXCEEDED` con `Retry-After` |
| Paso 2 desconocido, caducado, usado, o la cuenta cambió | `401` `SIGN_IN_EXPIRED` |
| Llave rechazada al iniciar sesión | `401` `PASSKEY_REJECTED` |
| Contraseña nueva ausente o no válida | `400` `ADMIN_USER_INVALID_NEW_PASSWORD` |
| Contraseña nueva que no se pidió | `422` `PASSWORD_CHANGE_NOT_REQUIRED` |
| Sin sesión activa | `401` `SESSION_REQUIRED` |
| Falta la llave reciente en una acción sensible | `401` `REAUTHENTICATION_REQUIRED` |
| Token XSRF ausente o incorrecto | `403` `XSRF_TOKEN_REJECTED` |
| Dentro de la sesión, petición de llave caducada o rechazada | `422` `PASSKEY_CHALLENGE_EXPIRED` o `PASSKEY_REJECTED` |
| La llave ya está registrada | `409` `ADMIN_USER_PASSKEY_TAKEN` |

Se auditan los inicios de sesión, sus fallos, los cierres, las revocaciones, las reautenticaciones, las llaves registradas y los cambios de contraseña. Nunca se audita lo que alguien escribió en un intento fallido.

## Alternativas descartadas

- **Abrir una sesión limitada tras la contraseña** para registrar la llave o cambiar la contraseña: cada ruta tendría que distinguirla de una completa.
- **Una respuesta propia para la contraseña caducada:** confirmaría que la contraseña era correcta.
- **Contar solo los fallos ya comprobados:** cientos de intentos simultáneos pasarían antes del primer recuento.
- **Proteger las rutas una a una:** un olvido dejaría una ruta abierta sin que nada fallara.

## Consecuencias

- Quien conozca un nombre de usuario puede obligar a esa cuenta a esperar, hasta 15 minutos cada vez, fallando a propósito. Se acepta porque la API administrativa solo está en la red interna y las sesiones abiertas no se ven afectadas.
- Quien tiene su contraseña generada caducada ve el mismo error que con una contraseña incorrecta; Recursos Humanos o un Administrador debe regenerarla.
- Cada petición lee la sesión, la cuenta y sus llaves en PostgreSQL. Si hiciera falta, se puede cachear ([ADR-015](ADR-015-admin-web-session.es.md)).
- Si Valkey no está disponible, no se puede iniciar sesión; las sesiones abiertas siguen funcionando.
