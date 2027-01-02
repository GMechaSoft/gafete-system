# ADR-015: Sesión de la interfaz web administrativa: cookie HttpOnly, sesión en servidor y «Mantener sesión activa» con tope

> Versión en inglés: [ADR-015-admin-web-session.en.md](ADR-015-admin-web-session.en.md)

**Estado:** Aceptado, concretado por [ADR-024](ADR-024-admin-sign-in-and-session-api.es.md) · **Fecha:** 2026-12-04 · **Relacionado:** RF-11, RF-12, RNF-SEG-03, [ADR-009](ADR-009-backend-architecture.es.md), [ADR-011](ADR-011-angular-admin-web.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)

## Contexto

- Tras usuario, contraseña y llave de acceso ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)), el navegador necesita una credencial para las peticiones siguientes. Quien la robe actúa como Recursos Humanos o Administrador sin pasar por la llave.
- Un token guardado en `localStorage` o `sessionStorage` lo puede leer cualquier script de la página: un solo XSS basta para llevárselo. Un JWT autocontenido, además, no se puede revocar antes de que caduque.
- El responsable de producto quiere una opción «Mantener sesión activa» al iniciar sesión, para no volver a autenticarse cada día.
- La web se sirve con nginx, que hace de *proxy* de `/api/` hacia la API administrativa en el mismo origen ([ADR-011](ADR-011-angular-admin-web.es.md)).

## Decisión

1. **Sesión en el servidor.** Al completar el segundo factor, el backend crea una sesión en PostgreSQL (usuario, si se pidió mantenerla, creación, última actividad, caducidad absoluta, última verificación de la llave) y entrega un identificador aleatorio de 32 bytes. Solo se guarda su hash, como con los tokens del QR ([ADR-010](ADR-010-identifiers-and-qr-tokens.es.md)). Revocar la sesión borra su fila.
2. **Cookie, nunca almacenamiento accesible desde JavaScript:** `__Host-session`, con `HttpOnly`, `Secure`, `SameSite=Strict` y `Path=/`. Angular no ve ni maneja la credencial; no se usan `localStorage`, `sessionStorage` ni JWT en el navegador.
3. **Duración:**

   | Opción al iniciar sesión | Cookie | La sesión termina |
   | --- | --- | --- |
   | Sin marcar | De sesión (sin `Max-Age`) | Al cerrar el navegador o tras **30 min** sin actividad |
   | «Mantener sesión activa» | Persistente | Dura hasta un tope absoluto de **30 días** desde el inicio de sesión |

   Los valores son sugeridos y configurables. La última actividad se actualiza como mucho una vez por minuto, para no escribir en cada petición.
4. **Reautenticación en acciones sensibles:** crear o habilitar Administradores, restablecer llaves, regenerar contraseñas de colaboradores, cambiar roles y registrar otra llave propia exigen una aserción de llave de acceso de los últimos **5 min**. Sin ella, la API responde `401` con `code: REAUTHENTICATION_REQUIRED` y la web pide la llave antes de reintentar. Una cookie robada no basta para esas acciones.
5. **Revocación:** cerrar sesión borra la sesión en el servidor y la cookie. Deshabilitar la cuenta, restablecer sus llaves, cambiar su rol o cambiar su contraseña revoca todas sus sesiones. El usuario puede cerrar todas sus sesiones abiertas.
6. **Fijación y CSRF:** el identificador se emite de nuevo tras completar el segundo factor; nunca se reutiliza uno anterior al inicio de sesión. Además de `SameSite=Strict`, las peticiones que cambian estado exigen el *token* XSRF de doble envío que Angular `HttpClient` gestiona de forma nativa (cookie `XSRF-TOKEN` legible y cabecera `X-XSRF-TOKEN`).
7. Ni el identificador de sesión ni su cookie se escriben en logs ni en auditoría. Inicio y cierre de sesión, reautenticaciones y revocaciones son eventos auditables (RF-09).

## Alternativas descartadas

- **JWT en `localStorage`:** expuesto a XSS y no revocable.
- **JWT en cookie HttpOnly:** resuelve el XSS, pero no se puede revocar al instante (deshabilitar una cuenta debe surtir efecto de inmediato), y la lista de revocación acabaría siendo una sesión en el servidor.
- **«Mantener sesión activa» sin caducidad:** una cookie robada, por ejemplo con malware en el equipo, serviría indefinidamente.

## Consecuencias

- Un XSS no puede llevarse la credencial. Puede actuar mientras la página esté abierta, pero no puede ejecutar acciones sensibles sin la llave del usuario.
- Revocar es inmediato, a cambio de leer la sesión en cada petición. Se puede cachear en Redis, invalidando la caché al revocar.
- Las cookies `__Host-` exigen HTTPS y servir la web y la API en el mismo origen, lo que ya se cumple con el *proxy* de nginx.
- Robar la cookie con acceso al equipo sigue siendo posible dentro del tope de 30 días. Cuando los navegadores lo soporten de forma general, se evaluará ligar la sesión al dispositivo (*Device Bound Session Credentials*).
