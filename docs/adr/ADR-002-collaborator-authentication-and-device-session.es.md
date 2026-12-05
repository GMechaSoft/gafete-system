# ADR-002: Autenticación del colaborador: biometría fuerte, bloqueo en primer plano y sesión de dispositivo única y revocable

> Versión en inglés: [ADR-002-collaborator-authentication-and-device-session.en.md](ADR-002-collaborator-authentication-and-device-session.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** HU-001 (RF-02 … RF-05, RF-07, RF-10, RF-11), RNF-SEG-02, [ADR-001](ADR-001-mobile-app.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)

## Contexto

- Hay que evitar la suplantación y el uso de dispositivos con biometría débil (reconocimiento facial 2D sin respaldo de hardware), y que el QR se siga renovando indefinidamente si el teléfono queda abierto.
- Pedir la contraseña periódicamente añade fricción sin mejorar la seguridad, porque el bloqueo en cada retorno a primer plano ya exige una autenticación local fuerte. Un PIN propio de la app añadiría almacenamiento, recuperación e intentos fallidos, que el sistema operativo ya resuelve.
- En Android, el «nivel 3» (*Class 3*) solo aplica a biometría. Para PIN y contraseñas Android mide la complejidad (todo patrón es complejidad baja), y leerla exige `DevicePolicyManager.getPasswordComplexity()` (Android 10+), que Expo no expone: hace falta un módulo nativo propio. Tampoco se puede aceptar solo contraseña, porque Android no informa el tipo de credencial y el diálogo del sistema deja usar cualquiera. iOS no expone la complejidad del código de bloqueo.
- Cada colaborador debe tener un solo dispositivo, y hace falta poder cerrar la sesión de un dispositivo concreto (pérdida, robo).

## Decisión

1. **Política de autenticación local:**

   | Plataforma | Se acepta | No se acepta |
   | --- | --- | --- |
   | Android, entregable mínimo | Solo biometría de nivel 3 (`BIOMETRIC_STRONG`) | Todo lo demás |
   | Android, iteración posterior | Además, la credencial del dispositivo con complejidad **alta** (`PASSWORD_COMPLEXITY_HIGH`: PIN de 8+ dígitos sin secuencias o contraseña de 6+ caracteres). Requiere el módulo nativo, el permiso `REQUEST_PASSWORD_COMPLEXITY` y Android 10+. | Biometría de nivel 2 o inferior, patrones, PIN o contraseñas de complejidad baja o media |
   | iOS (posterior) | Biometría (Face ID / Touch ID) | Código de bloqueo como alternativa |

   Sin un método aceptado, el modo Colaborador no está disponible y la app explica el motivo (CA-24). El aplicativo **no** tiene PIN ni patrón propios. Hasta que exista el módulo nativo, `DeviceSecurityInspector` devuelve la complejidad como `unknown` y `resolveLocalAuthMethod` la trata como no aceptable ([ADR-001](ADR-001-mobile-app.es.md)).
2. **Bloqueo en cada entrada o retorno a primer plano**, sin tiempos de gracia en segundo plano.
3. **Rotación del código** (el mismo en el QR y en el valor digitable, [ADR-016](ADR-016-web-verification-and-manual-code.es.md)) cada **120 s**, con TTL de **125 s** (intervalo más 5 s de margen; configurables), hasta una ventana continua de **5 min**. Después se detiene la renovación y se exige de nuevo la biometría. El temporizador de rotación cuenta desde la **última emisión**: un refresco manual emite un código nuevo con su propia vigencia y reinicia el temporizador, de modo que la siguiente rotación automática ocurre un intervalo completo después del refresco y nunca choca con el límite de 10 s entre emisiones (RF-04). Ni el refresco ni la rotación extienden la ventana de 5 min.
4. **Sesión del dispositivo sin caducidad por tiempo.** El colaborador escribe usuario y contraseña solo en el primer acceso del dispositivo, y cambia la contraseña generada (inicial o regenerada) en ese momento. La credencial de sesión de larga duración se guarda en `SecureSessionStore` (Android Keystore, `requireAuthentication`) y sirve para obtener *access tokens* de vida corta.
5. **Una sesión activa por colaborador en el servidor:** una tabla de sesiones con restricción única parcial. Cada sesión tiene id, dispositivo, fecha de creación y fecha de revocación. La credencial del teléfono y los *access tokens* llevan el id de sesión.
6. **Revocación** en la misma transacción que la causa: al iniciar sesión en otro dispositivo (la nueva sesión reemplaza a la anterior) y al regenerar la contraseña. El dispositivo revocado recibe `401` en su siguiente llamada y vuelve al inicio de sesión. Tras confirmar la transacción, el *handler* que revoca borra en Redis el código vigente del colaborador y su puntero (operación atómica de [ADR-010](ADR-010-identifiers-and-qr-tokens.es.md) §6) e invalida su caché de estado y sesión (punto 7): los códigos emitidos por el dispositivo revocado se rechazan aunque no hayan caducado (CA-43). Si Redis falla, el borrado se reintenta de forma acotada y el fallo se registra; en el peor caso el código residual caduca con su TTL (125 s con los valores por defecto).
7. **Cada emisión o renovación de código** comprueba que el colaborador esté activo y que su sesión siga activa. Esta consulta se puede cachear en Redis por colaborador; la caché se elimina al revocar la sesión y cada vez que el colaborador cambia a un estado que no permite emitir (suspendido o retirado), en el *handler* de ese cambio y tras confirmar la transacción. Así la siguiente renovación lee el estado vigente y se rechaza (CA-05, CA-26). La verificación del cliente sigue comprobando el estado del colaborador (CA-15).
8. **Llaves de acceso en el móvil: diferidas.** Requieren una librería nativa que Expo Go no incluye. Cuando se añadan, serán una alternativa a la contraseña para iniciar sesión en el dispositivo, con el mismo `PasskeyVerifier` y el mismo RP ID que la web ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)). El dominio del RP deberá publicar `/.well-known/assetlinks.json` con la huella del certificado de firma de la app.

## Consecuencias

- La máquina de estados no depende de temporizadores en segundo plano, y la vigencia de cada QR y la ventana de emisión quedan acotadas.
- No hay contraseñas repetidas: la seguridad local depende de la biometría del sistema operativo.
- Como la sesión no caduca, revocar el acceso depende del backend: regenerar la contraseña o iniciar sesión en otro teléfono cierra la sesión e invalida el código vigente de inmediato; suspender o retirar al colaborador deja la sesión abierta, pero corta la emisión desde la siguiente renovación y hace que sus códigos se rechacen al verificarse.
- El entregable mínimo no necesita módulo nativo. Los colaboradores con teléfonos sin biometría de nivel 3 quedan sin modo Colaborador hasta la iteración posterior.
- Un colaborador que cambia de teléfono sin acceso al anterior solo necesita su contraseña. Si la olvidó, Recursos Humanos – Gestión la regenera.
