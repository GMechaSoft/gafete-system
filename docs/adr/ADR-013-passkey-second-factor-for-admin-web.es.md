# ADR-013: Segundo factor con llaves de acceso (*passkeys*) en la interfaz web administrativa

> Versión en inglés: [ADR-013-passkey-second-factor-for-admin-web.en.md](ADR-013-passkey-second-factor-for-admin-web.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** RF-11, RF-12, ADR-011, RNF-SEG-03

## Contexto

- Recursos Humanos y Administrador pueden crear colaboradores, regenerar contraseñas y suspender cuentas: una cuenta administrativa comprometida permite emitir gafetes falsos.
- Usuario y contraseña solos son vulnerables a phishing y reutilización de contraseñas.
- Las llaves de acceso (WebAuthn / FIDO2) resisten phishing (están ligadas al dominio), no exponen secretos al servidor y pueden guardarse en Android, iOS, gestores de contraseñas o llaves físicas.

## Decisión

1. El inicio de sesión web es **usuario y contraseña seguido de una aserción WebAuthn** con verificación de usuario obligatoria (`userVerification: 'required'`).
2. Registro de la llave obligatorio en el primer ingreso (incluido el asistente del primer Administrador), antes de cualquier función. Se permiten varias llaves por usuario.
3. En el backend, una librería WebAuthn mantenida (p. ej. `@simplewebauthn/server`) detrás de un puerto `PasskeyVerifier`; en Angular, su contraparte de navegador. Por cada llave se guardan en PostgreSQL el id de credencial, la clave pública, el contador de firmas y los transportes; nunca material privado.
4. El *challenge* es aleatorio, de un solo uso y de vida corta (mismo tratamiento que los tokens efímeros: Redis con TTL).
5. El RP ID es el dominio de la interfaz web; se exige HTTPS (salvo `localhost` en desarrollo).

## Consecuencias

- Las cuentas administrativas resisten phishing y robo de contraseñas.
- El despliegue necesita un dominio fijo y TLS; cambiar de dominio invalida las llaves registradas.
- Si un Administrador pierde todas sus llaves, otro Administrador las restablece; si no queda ninguno con acceso, se usa la recuperación de [ADR-014](ADR-014-admin-setup-and-recovery-code.es.md).
- Las pruebas de extremo a extremo necesitan un autenticador virtual (p. ej. el de Chrome DevTools Protocol / Playwright).
