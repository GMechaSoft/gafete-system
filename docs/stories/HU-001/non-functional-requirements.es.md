# HU-001 · Requerimientos no funcionales

> Versión en inglés: [non-functional-requirements.en.md](non-functional-requirements.en.md) · Historia: [README.es.md](README.es.md)

Los RNF de los documentos originales HU-001.1 y HU-001.2 se consolidaron por categoría, fusionando los que expresaban lo mismo. La [tabla de trazabilidad](#trazabilidad-con-los-identificadores-originales) al final conserva la correspondencia con los identificadores anteriores.

## Seguridad (SEG)

### RNF-SEG-01: Fuente de verdad en servidor y QR opaco efímero

* Los datos de identidad mostrados al cliente deben provenir siempre del backend y no de lo que renderice o manipule el dispositivo del colaborador.
* El QR solo transporta un identificador efímero/opaco de corta vida, nunca datos personales en claro; la identidad del colaborador se resuelve en backend y se entrega a la app del cliente tras validar vigencia, consumo y estado activo.

### RNF-SEG-02: Biometría fuerte y bloqueo estricto en primer plano

* La autenticación biométrica del colaborador debe exigir credenciales de alta seguridad respaldadas por hardware (rechazando desbloqueo facial 2D/débil) y ejecutarse al entrar o volver a primer plano, así como al agotarse la ventana continua de renovación.
* En el entregable mínimo solo se admite biometría de nivel 3; sin ella el modo Colaborador no está disponible. En una iteración posterior, Android admitirá además la credencial de bloqueo del dispositivo con complejidad alta. El aplicativo no gestiona PIN ni patrón propios ([ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.es.md)).

### RNF-SEG-03: Validación de entrada, configuración y manejo de errores

* Toda entrada externa debe validarse estrictamente (rechazando cadenas vacías o de solo espacios, aplicando límites de longitud y tipos) y las variables de entorno críticas deben validarse al arrancar.
* Los errores de dominio y validación deben traducirse a códigos y formatos de error consistentes mediante filtros globales, evitando fugas de trazas internas o `500` por errores de validación/negocio.
* CORS, autenticación/autorización y exposición de documentación interactiva deben configurarse de forma segura según el entorno.

### RNF-SEG-04: API pública y API administrativa separadas

* Las operaciones que usan los colaboradores y los clientes (inicio de sesión del dispositivo, cambio de contraseña, emisión y verificación de QR) forman la **API pública**, pensada para estar expuesta a internet.
* Las operaciones de Recursos Humanos y Administrador (gestión de colaboradores y cuentas, asistente del primer Administrador, recuperación) forman la **API administrativa**, pensada para estar solo dentro de la red de la empresa.
* Cada API se despliega como un proceso independiente: la pública **no contiene** las rutas administrativas (no basta con protegerlas; no existen en ella) y la administrativa puede publicarse en otra red, otro host u otro puerto sin cambiar código.
* La red no sustituye la autenticación: la API administrativa exige su propia autenticación y autorización por rol aunque esté en la red interna (RF-11, RF-12).
* Ver [ADR-009](../../adr/ADR-009-backend-architecture.es.md).

### RNF-SEG-05: Protección del código de verificación frente a la adivinación

* La verificación limita siempre los intentos fallidos por origen (con bloqueo progresivo) y avisa cuando los fallos totales se disparan; responde igual ante cualquier rechazo.
* La resistencia a la adivinación depende del formato que configure cada empresa (RF-13). El sistema avisa al arrancar si el formato está por debajo del recomendado para producción, y documenta el riesgo de cada formato ([ADR-016](../../adr/ADR-016-web-verification-and-manual-code.es.md) §8).
* El servidor nunca guarda el código legible ni un valor del que pueda recuperarse sin un secreto que no esté en el mismo almacén.
* Ver [ADR-016](../../adr/ADR-016-web-verification-and-manual-code.es.md).

## Privacidad (PRI)

### RNF-PRI-01: Minimización de datos personales (PII)

* Solo deben exponerse ante el cliente los datos mínimos necesarios para identificar al colaborador durante una visita.
* El permiso de ubicación en el cliente es opcional en esta fase y nunca debe impedir la verificación si no se concede.

## Rendimiento (RND)

### RNF-RND-01: Baja latencia y auditoría desacoplada

* La emisión y validación de códigos QR deben resolverse con baja latencia utilizando Redis para el estado efímero.
* La publicación y escritura de auditoría (PostgreSQL liviano y almacenes detallados vía RabbitMQ) debe ocurrir de forma asíncrona, sin bloquear ni degradar la respuesta al cliente ni al colaborador.

## Escalabilidad (ESC)

### RNF-ESC-01: Control de crecimiento de datos

* El modelo de datos y de auditoría debe evitar el crecimiento exponencial por consultas o rotaciones periódicas automáticas, separando el estado efímero de los eventos auditables.
* El estado efímero del QR debe expirar automáticamente en Redis, sin inflar tablas relacionales con cada rotación.
* Los almacenes de auditoría deben soportar crecimiento sostenido (particionamiento/retención en PostgreSQL y almacenamiento de objetos con retención inmutable para la auditoría detallada).

## Arquitectura (ARC)

### RNF-ARC-01: Aislamiento de dominio y mapeo explícito entre capas

* El modelo de dominio no debe importar librerías de persistencia, frameworks web ni brokers.
* Las entidades de base de datos deben residir en infraestructura y transformarse hacia/desde el dominio mediante mapeadores explícitos, impidiendo que la lógica de rehidratación/persistencia altere el dominio o viceversa.

### RNF-ARC-02: Uso de paquete CQRS estándar

* La separación entre comandos, consultas y eventos en la capa de aplicación debe apoyarse en un paquete CQRS establecido (evitando construir un bus o despachador propio desde cero).

### RNF-ARC-03: Extensibilidad de las reglas de verificación

* La arquitectura debe separar claramente el núcleo de negocio/validación y los contratos de verificación, de modo que futuras reglas (autenticación de clientes, visitas autorizadas, políticas de ubicación) puedan incorporarse sin reescribir el flujo base.

### RNF-ARC-04: Independencia de la plataforma móvil

* El entregable mínimo solo se ejecuta y prueba en Android, pero la app móvil accede a las capacidades nativas (autenticación local, almacenamiento seguro, inspección de la seguridad del dispositivo) solo a través de puertos, de modo que iOS se implemente añadiendo adaptadores, sin cambiar pantallas, máquina de estados ni políticas ([ADR-001](../../adr/ADR-001-mobile-app.es.md)).

### RNF-ARC-05: Varias capas de API sobre una misma capa de aplicación

* Las dos API (RNF-SEG-04) son adaptadores de entrada distintos sobre los mismos comandos, consultas, dominio e infraestructura. Ninguna regla de negocio se duplica en una API; si las dos necesitan la misma operación, ambas despachan el mismo comando.
* Añadir otra API más adelante (por ejemplo, integraciones de terceros) no debe requerir cambios en el dominio ni en la aplicación ([ADR-009](../../adr/ADR-009-backend-architecture.es.md)).

## Mantenibilidad (MNT)

### RNF-MNT-01: Testabilidad, observabilidad y portabilidad

* La lógica de dominio y los casos de uso CQRS deben ser altamente testeables de forma aislada mediante mocks/fakes de puertos, complementados con pruebas de integración y de flujo móvil.
* El sistema debe contar con *logging* estructurado, correlación de eventos (`event_id`) y configuración portable mediante variables de entorno y contenedores.

## Experiencia de uso (UX)

### RNF-UX-01: Baja fricción en el cliente

* El flujo de escaneo del cliente debe ser rápido, sin inicio de sesión en esta fase y sin bloquearse si no se conceden permisos de ubicación.

## Trazabilidad con los identificadores originales

| Identificador actual | Origen en HU-001.1 | Origen en HU-001.2 |
| --- | --- | --- |
| RNF-SEG-01 | RNF-01 | RNF-SEG-01 |
| RNF-SEG-02 | — | RNF-SEG-02 |
| RNF-SEG-03 | — | RNF-SEG-03 |
| RNF-PRI-01 | RNF-02 | RNF-UX-01 (parte de privacidad) |
| RNF-RND-01 | RNF-03 | RNF-RND-01 |
| RNF-ESC-01 | RNF-04 | RNF-ESC-01 |
| RNF-ARC-01 | — | RNF-ARC-01 |
| RNF-ARC-02 | — | RNF-ARC-02 |
| RNF-ARC-03 | RNF-05 | — |
| RNF-ARC-04 | — (nuevo) | — (nuevo) |
| RNF-SEG-04 | — (nuevo) | — (nuevo) |
| RNF-SEG-05 | — (nuevo) | — (nuevo) |
| RNF-ARC-05 | — (nuevo) | — (nuevo) |
| RNF-MNT-01 | — | RNF-MNT-01 |
| RNF-UX-01 | — | RNF-UX-01 (parte de fricción) |
