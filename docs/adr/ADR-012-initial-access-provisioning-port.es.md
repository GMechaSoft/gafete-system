# ADR-012: Puerto de provisión del acceso inicial (contraseña aleatoria hoy, invitación por correo después)

> Versión en inglés: [ADR-012-initial-access-provisioning-port.en.md](ADR-012-initial-access-provisioning-port.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** RF-10, RF-11, RF-12, RNF-SEG-03, RNF-ARC-03, [ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md), [ADR-021](ADR-021-collaborator-onboarding.es.md)

## Contexto

- Al dar de alta un colaborador hay que entregarle un acceso inicial.
- Una contraseña común para todos permitiría entrar como cualquier colaborador que aún no la haya cambiado.
- La meta a corto plazo es conectar una cuenta de correo corporativa y enviar una invitación con la que el colaborador cree su contraseña desde cero; hoy esa integración sería complejidad adicional.

## Decisión

1. Un puerto de aplicación, invocado por el caso de uso de alta:

   ```ts
   interface InitialAccessResult {
     kind: 'TEMPORARY_PASSWORD';
     temporaryPassword: string;
   }

   interface IssuedInitialAccess {
     passwordHash: string; // lo que guarda la cuenta nueva
     result: InitialAccessResult; // lo que ve, una sola vez, quien la crea
   }

   interface InitialAccessProvisioner {
     issue(): Promise<IssuedInitialAccess>;
   }
   ```

   El puerto no guarda ni envía nada: el *handler* guarda el hash con la cuenta dentro de su unidad de trabajo ([ADR-021](ADR-021-collaborator-onboarding.es.md) §5). Sirve igual para colaboradores y para cuentas administrativas. El adaptador de invitaciones añadirá la variante `{ kind: 'INVITATION_SENT'; expiresAt: Date }`, un token de invitación en lugar del hash y el envío del correo después del *commit*.

2. **Adaptador actual — contraseña aleatoria:** 16 caracteres elegidos con `crypto.randomInt` de un alfabeto legible de 31 símbolos (minúsculas sin `i`, `l` ni `o`, y dígitos del 2 al 9): unos 79 bits, distinta para cada cuenta. Se guarda solo su hash Argon2id ([ADR-018](ADR-018-password-hashing-argon2id-node-crypto.es.md)) con la marca «debe cambiarla». El texto plano solo viaja en la respuesta del alta hacia Recursos Humanos; nunca se registra en logs ni en auditoría.
3. **Adaptador futuro — invitación por correo:** token de invitación de un solo uso y con caducidad (mismo tratamiento que el token del QR: aleatorio, se guarda solo el hash), enviado mediante un puerto `EmailSender` conectado a la cuenta corporativa configurada. El colaborador crea su contraseña al aceptar la invitación; no existe contraseña generada.
4. El adaptador activo se elige por configuración. La interfaz web muestra la contraseña o el aviso de invitación enviada según el `kind` del resultado.
5. **Cuentas administrativas** (Recursos Humanos y Administrador): reciben su acceso inicial por el mismo puerto y con las mismas reglas: contraseña aleatoria, solo el hash guardado, cambio obligatorio en el primer ingreso y caducidad al final del día (RF-11). La ve solo quien crea la cuenta, en la respuesta de la creación. Hay dos excepciones:
   - **Administrador creado pendiente por Recursos Humanos:** no se genera contraseña al crearlo. Se genera al **habilitarlo**, y solo la ve quien lo habilita: un Administrador o la recuperación ([ADR-014](ADR-014-admin-setup-and-recovery-code.es.md)). Si Recursos Humanos conociera esa contraseña, podría entrar antes que la persona legítima en cuanto se habilitara la cuenta, registrar su propia llave de acceso (RF-12) y quedarse con un Administrador, justo lo que RF-11 prohíbe.
   - **Asistente del primer Administrador:** la persona define su propia contraseña; no se genera ninguna.

## Consecuencias

- Pasar a invitaciones no cambia el contrato de la API, que distingue los resultados por `kind`. Sí amplía el puerto y añade al alta el envío posterior al *commit* (§1).
- La interfaz web debe tratar ambos resultados desde el principio.
- Mientras se use la contraseña aleatoria, su entrega al colaborador depende de Recursos Humanos (canal fuera del sistema).
- La invitación usará el correo corporativo del colaborador, obligatorio desde el alta (RF-11).
