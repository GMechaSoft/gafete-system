# ADR-014: Código de servidor para el primer Administrador y la recuperación de Administradores

> Versión en inglés: [ADR-014-admin-setup-and-recovery-code.en.md](ADR-014-admin-setup-and-recovery-code.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** RF-11, RF-12, [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)

## Contexto

- El primer Administrador se crea con un asistente, y nadie debe poder adelantarse al dueño legítimo del sistema.
- Si ningún Administrador puede entrar (llaves perdidas, un Administrador que desaparece), hace falta una salida que no dependa de Recursos Humanos: si Recursos Humanos pudiera habilitar Administradores, podría crearse los suyos.
- Ese mecanismo no debe abrir una puerta a intrusos. Para el entregable mínimo se prefiere una versión simple y dejar el endurecimiento como requisito previo a producción.

## Decisión

1. **Prueba de control del servidor:** el asistente y la recuperación exigen un *código de servidor*, una clave secreta definida en las variables de entorno o en la configuración privada del servidor. Es la misma frontera de confianza que ya tiene quien administra la infraestructura. Si no está definida, ni el asistente ni la recuperación están disponibles.
2. **Disponibilidad:**
   - El asistente solo existe mientras no haya ningún Administrador.
   - La recuperación está **desactivada por defecto** y se activa con una opción de configuración al poner en marcha el aplicativo. Mientras está desactivada, sus rutas responden `404`.
3. **Alcance mínimo de la recuperación:** solo habilitar una cuenta de Administrador pendiente (al habilitarla se genera su contraseña inicial, que solo ve quien usa la recuperación, [ADR-012](ADR-012-initial-access-provisioning-port.es.md) §5), o registrar una llave nueva a un Administrador que demuestre conocer su contraseña. No crea usuarios ni cambia roles. Recursos Humanos nunca habilita Administradores.
4. El código nunca se incluye en respuestas HTTP ni se escribe en logs o auditoría.
5. **Auditoría en el entregable mínimo:** crear el primer Administrador, habilitar un Administrador por recuperación y registrarle una llave por recuperación generan ya un evento de auditoría ordinario ([ADR-004](ADR-004-two-tier-async-audit.es.md)), con el origen (`setup-wizard` o `recovery`), el Administrador afectado y la IP, nunca el código. Los intentos fallidos solo se registran en el log por ahora.
6. **Concurrencia del asistente:** «no existe ningún Administrador» se comprueba dentro de la misma transacción que crea el primero, serializada (bloqueo de fila sobre un registro único de instalación, o restricción única equivalente). Si llegan dos envíos a la vez, solo uno crea el Administrador; el otro recibe `409` y el asistente deja de estar disponible.
7. **Pendiente antes de producción (bloqueante):**
   - un solo uso persistido (el hash del código usado se guarda y no vuelve a aceptarse);
   - caducidad corta (sugerido: 30 minutos desde el arranque);
   - límite de intentos con bloqueo temporal;
   - entropía mínima (un valor débil impide arrancar) y comparación en tiempo constante;
   - opcionalmente, generar el código al arrancar con un CSPRNG y escribirlo una sola vez en el log con nivel `WARN`;
   - elevar a severidad alta los eventos del punto 5, auditar también los intentos fallidos y la activación de la recuperación, y una línea `WARN` por cada uno;
   - control de cambios de la configuración del servidor.

## Consecuencias

- Recursos Humanos puede preparar la cuenta de un nuevo Administrador, pero no habilitarla, y un Administrador nunca queda bloqueado sin salida.
- En esta fase, quien tenga acceso a la configuración del servidor puede crear o habilitar un Administrador. Es aceptable para un laboratorio en un entorno controlado, no para producción; el punto 7 bloquea el paso a producción.
- Usar la recuperación exige reiniciar el servicio para activarla y desactivarla, lo que la hace deliberada y visible.
