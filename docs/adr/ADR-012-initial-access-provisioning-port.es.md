# ADR-012: Puerto de provisión del acceso inicial (contraseña aleatoria hoy, invitación por correo después)

> Versión en inglés: [ADR-012-initial-access-provisioning-port.en.md](ADR-012-initial-access-provisioning-port.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** RF-10, RF-11, RF-12, RNF-SEG-03, RNF-ARC-03

## Contexto

- Al dar de alta un colaborador hay que entregarle un acceso inicial.
- Una contraseña común para todos permitiría entrar como cualquier colaborador que aún no la haya cambiado.
- La meta a corto plazo es conectar una cuenta de correo corporativa y enviar una invitación con la que el colaborador cree su contraseña desde cero; hoy esa integración sería complejidad adicional.

## Decisión

1. Un puerto de aplicación, invocado por el caso de uso de alta:

   ```ts
   type InitialAccessResult =
     | { kind: 'TEMPORARY_PASSWORD'; temporaryPassword: string }
     | { kind: 'INVITATION_SENT'; expiresAt: Date };

   interface InitialAccessProvisioner {
     provision(collaborator: CollaboratorAccessTarget): Promise<InitialAccessResult>;
   }
   ```

2. **Adaptador actual — contraseña aleatoria:** generada con un CSPRNG, distinta por colaborador y conforme a la política de contraseñas; se guarda solo su hash (algoritmo lento: Argon2id o PBKDF2) con la marca «debe cambiarla». El texto plano solo viaja en la respuesta del alta hacia Recursos Humanos; nunca se registra en logs ni en auditoría.
3. **Adaptador futuro — invitación por correo:** token de invitación de un solo uso y con caducidad (mismo tratamiento que el token del QR: aleatorio, se guarda solo el hash), enviado mediante un puerto `EmailSender` conectado a la cuenta corporativa configurada. El colaborador crea su contraseña al aceptar la invitación; no existe contraseña generada.
4. El adaptador activo se elige por configuración. La interfaz web muestra la contraseña o el aviso de invitación enviada según el `kind` del resultado.
5. **Cuentas administrativas** (Recursos Humanos y Administrador): reciben su acceso inicial por el mismo puerto y con las mismas reglas: contraseña aleatoria, solo el hash guardado, cambio obligatorio en el primer ingreso y caducidad al final del día (RF-11). La ve solo quien crea la cuenta, en la respuesta de la creación. Hay dos excepciones:
   - **Administrador creado pendiente por Recursos Humanos:** no se genera contraseña al crearlo. Se genera al **habilitarlo**, y solo la ve quien lo habilita: un Administrador o la recuperación ([ADR-014](ADR-014-admin-setup-and-recovery-code.es.md)). Si Recursos Humanos conociera esa contraseña, podría entrar antes que la persona legítima en cuanto se habilitara la cuenta, registrar su propia llave de acceso (RF-12) y quedarse con un Administrador, justo lo que RF-11 prohíbe.
   - **Asistente del primer Administrador:** la persona define su propia contraseña; no se genera ninguna.

## Consecuencias

- Pasar a invitaciones no cambia el caso de uso de alta ni el contrato de la API; solo se añade un adaptador y su configuración.
- La interfaz web debe tratar ambos resultados desde el principio.
- Mientras se use la contraseña aleatoria, su entrega al colaborador depende de Recursos Humanos (canal fuera del sistema).
- La invitación usará el correo corporativo del colaborador, obligatorio desde el alta (RF-11).
