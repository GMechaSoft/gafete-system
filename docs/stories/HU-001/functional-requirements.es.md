# HU-001 · Requerimientos funcionales

> Versión en inglés: [functional-requirements.en.md](functional-requirements.en.md) · Historia: [README.es.md](README.es.md)

## RF-01: Selección de modo unificado (Cliente / Colaborador)

* Al iniciar la aplicación unificada, el usuario debe poder elegir entre operar como **Cliente** o como **Colaborador**.
* La selección puede recordarse como preferencia local para futuros inicios, permitiendo cambiar de modo cuando sea necesario.

Decisión relacionada: [ADR-001](../../adr/ADR-001-mobile-app.es.md).

## RF-02: Autenticación biométrica fuerte del colaborador

* El modo **Colaborador** debe exigir autenticación biométrica de alto nivel respaldada por hardware (por ejemplo, huella dactilar hardware o Face ID con hardware compatible tipo 3D/TrueDepth).
* El sistema debe rechazar métodos biométricos débiles o puramente ópticos/2D sin respaldo de seguridad equivalente (como el desbloqueo facial básico en tabletas sin sensor adecuado).
* **Android (entregable mínimo):** solo se acepta biometría de nivel 3.
* **Android (iteración posterior):** si el dispositivo no tiene biometría de nivel 3, se aceptará la **credencial de bloqueo del dispositivo** (del sistema operativo, no del aplicativo) con **complejidad alta**: PIN de al menos 8 dígitos sin secuencias repetidas ni ordenadas, o contraseña alfabética o alfanumérica de al menos 6 caracteres; nunca patrones. Requiere un módulo nativo propio ([ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.es.md)).
* **iOS:** solo se acepta biometría (Face ID o Touch ID); el código de bloqueo no es alternativa.
* Si el dispositivo no cumple ninguna de las opciones de su plataforma, el modo Colaborador no está disponible.
* Cuando se habilite la alternativa de Android, «autenticación biométrica fuerte» la incluirá en este documento.

Decisiones relacionadas: [ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.es.md), [ADR-001](../../adr/ADR-001-mobile-app.es.md).

## RF-03: Bloqueo al pasar a primer plano

* Cada vez que la aplicación entra o vuelve a primer plano en modo **Colaborador**, debe bloquear el gafete y exigir autenticación biométrica fuerte antes de mostrar o activar/reanudar la generación de códigos QR.

## RF-04: Generación y rotación temporal del código QR

* Una vez autenticado en primer plano, el colaborador debe poder ver su gafete digital (foto, nombre, apellido y demás datos mínimos definidos) junto con un código QR respaldado por un **código temporal único**, el mismo que se puede digitar (RF-13).
* Mientras permanezca en primer plano dentro de la ventana permitida, la aplicación debe rotar el código periódicamente (sugerido: **cada 120 segundos**). Cada código caduca al terminar su intervalo más un margen de **5 segundos**. Ambos valores son configurables.
* Emitir un código nuevo (por rotación o por refresco) **invalida de inmediato el anterior**: en cada momento el colaborador tiene como máximo un código válido.
* El colaborador dispone de un botón para **refrescar** el QR, que emite un código nuevo sin esperar la rotación automática. Solo está disponible con el gafete desbloqueado y dentro de la ventana de RF-05, y no la extiende. El código refrescado tiene su propia vigencia completa y reinicia el temporizador de rotación: la siguiente rotación automática ocurre un intervalo de rotación después del refresco.
* El refresco está **limitado** para evitar abusos: entre dos emisiones de código del mismo colaborador deben pasar al menos **10 segundos** (valor sugerido, configurable). El límite lo aplica el backend; la app solo deshabilita el botón mientras tanto.
* Bajo el QR, el gafete muestra el **mismo código** escrito, con su tiempo restante, para clientes que no pueden escanear, salvo que la empresa haya deshabilitado la digitación (RF-13).
* Ni las rotaciones automáticas ni los refrescos manuales se registran como eventos de auditoría.

## RF-05: Límite de renovación continua y re-autenticación obligatoria

* Tras una autenticación biométrica, el sistema debe permitir la renovación continua del QR solo hasta alcanzar un **tiempo máximo de renovación en primer plano** (sugerido: **5 minutos**).
* Al cumplirse ese tiempo máximo, la aplicación debe detener la renovación automática, ocultar/invalidar el QR en pantalla y exigir nuevamente autenticación biométrica para continuar.

## RF-06: Escaneo y verificación desde la aplicación del cliente (baja fricción)

* El modo **Cliente** debe permitir escanear el código QR del colaborador sin requerir inicio de sesión en esta etapa inicial.
* Al escanear, la aplicación del cliente debe consultar el backend con el código temporal leído y mostrar al instante la información oficial del colaborador (foto, nombre, apellido, datos mínimos de identificación y estado/sello de verificación).
* La verificación es presencial: quien verifica debe comparar la foto devuelta por el servidor con la persona que tiene delante, no solo con lo que muestra el móvil del colaborador. La pantalla de resultado lo indica de forma visible (aplica también a la web de verificación, RF-13).

## RF-07: Control de vigencia, unicidad y estado laboral

* El backend debe validar que el código temporal exista, no haya expirado y cumpla la regla de uso/vigencia definida (evitando reutilización indebida o uso de capturas caducadas/compartidas).
* El código temporal es de **un solo uso**: la primera consulta lo consume y cualquier consulta posterior con el mismo código se rechaza. Consumir un código no genera otro automáticamente: para una nueva verificación se usa el de la siguiente rotación o uno pedido con el botón de refresco (RF-04).
* El backend debe verificar que el colaborador se encuentre activo en el sistema; si está suspendido o retirado, debe impedir la emisión de nuevos códigos o rechazar la verificación.

Decisión relacionada: [ADR-003](../../adr/ADR-003-redis-tokens-postgresql-master-data.es.md).

## RF-08: Captura opcional de contexto y evolución futura

* El flujo del cliente puede enviar contexto opcional (como ubicación geográfica si el usuario otorga permiso) sin bloquear la verificación si el permiso es denegado.
* El diseño debe contemplar evolución futura (en fases posteriores) para autenticación de clientes, asociación de la verificación a un cliente específico, exigencia de ubicación y validación previa de **visita autorizada**.

Decisión relacionada: [ADR-005](../../adr/ADR-005-progressive-extensibility.es.md).

## RF-09: Auditoría asíncrona en dos niveles

* Los eventos auditables relevantes (autenticaciones/bloqueos del colaborador, escaneos/validaciones de QR, altas, ediciones y cambios de estado del colaborador) deben enviarse de forma asíncrona vía **RabbitMQ** sin bloquear el flujo principal.
* Los eventos que solo ocurren en el dispositivo (autenticaciones locales y bloqueos del gafete) los envía la app al backend en segundo plano, sin que el colaborador espere; si no hay conexión, los envía después. El backend los recibe y los encola para su registro.
* Se debe registrar una **auditoría liviana** en **PostgreSQL** para consultas rápidas y una **auditoría detallada** (incluyendo contexto/ubicación cuando aplique) en un almacén **inmutable** (almacenamiento de objetos compatible con **S3**), que no se pueda alterar ni borrar desde la base transaccional. La lectura del registro liviano se hace a través de un puerto independiente del motor de base de datos, que usarán las consultas de la interfaz administrativa (fuera del alcance de esta historia). Cada evento debe contar con un identificador de correlación (`event_id`).

Decisión relacionada: [ADR-004](../../adr/ADR-004-two-tier-async-audit.es.md).

## RF-10: Autenticación del colaborador ante el backend

* El primer acceso del colaborador en un dispositivo se realiza con **usuario y contraseña**. En su primer ingreso, y siempre que ingrese con una contraseña regenerada por Recursos Humanos, debe cambiarla antes de continuar.
* **Un solo dispositivo por colaborador:** iniciar sesión en un dispositivo nuevo cierra automáticamente la sesión del anterior, que deja de poder emitir códigos. Cerrar una sesión invalida de inmediato el código vigente del colaborador.
* La sesión del dispositivo **no expira por tiempo**: solo se cierra al iniciar sesión en otro dispositivo o cuando Recursos Humanos regenera la contraseña (RF-11). Mientras siga abierta no se vuelve a pedir la contraseña; las autenticaciones posteriores (RF-03, RF-05) son locales (RF-02).
* Solo un colaborador autenticado y activo, desde su dispositivo asociado, puede solicitar la emisión de códigos temporales; suspenderlo o retirarlo corta la emisión aunque su sesión siga abierta (RF-07). El estado se valida en cada solicitud de emisión o renovación de código.

Decisiones relacionadas: [ADR-002](../../adr/ADR-002-collaborator-authentication-and-device-session.es.md), [ADR-001](../../adr/ADR-001-mobile-app.es.md).

## RF-11: Gestión de colaboradores y roles administrativos

* Existen cuatro roles:

  | Rol | Permisos en esta fase |
  | --- | --- |
  | **Colaborador** | Solo generar y mostrar su propio gafete. Sin acceso a la interfaz administrativa. |
  | **Recursos Humanos – Consulta** | Solo lectura de **colaboradores**: ver sus datos y, por ejemplo, comprobar si siguen activos. No ve a otros usuarios administrativos. Pensado para aprendices o ayudantes. |
  | **Recursos Humanos – Gestión** | Dar de alta colaboradores, editar sus datos, cambiar su estado (activo, suspendido, retirado) y regenerar su contraseña. Crear, habilitar y deshabilitar cuentas de Recursos Humanos de ambos tipos. Ver la lista de usuarios administrativos con sus roles. Crear cuentas de Administrador **pendientes de habilitación** y **deshabilitar** Administradores. |
  | **Administrador** | Todo lo de Recursos Humanos – Gestión, más crear Administradores ya habilitados, **habilitar o reactivar** Administradores y **restablecer** las llaves de acceso de otros usuarios administrativos. En una fase posterior, además, consultar la bitácora de auditoría. |

* Puede haber **varios Administradores**, y siempre debe existir **al menos uno habilitado**: el sistema rechaza deshabilitar o quitar el rol al último, lo pida quien lo pida.
* **Recursos Humanos nunca puede habilitar ni reactivar un Administrador.** Solo lo hace un Administrador habilitado o el procedimiento de recuperación (RF-12). Así Recursos Humanos no puede crearse sus propios Administradores.
* **Restablecer llaves de acceso** elimina las llaves registradas del usuario; en su siguiente ingreso registra una nueva (RF-12). El Administrador nunca ve ni puede usar llaves ajenas: la parte privada de una llave no sale del dispositivo del usuario.
* La primera cuenta de Recursos Humanos la registra un Administrador; después, Recursos Humanos – Gestión puede crear otras.
* Las cuentas administrativas reciben también una **contraseña inicial aleatoria**, con las mismas reglas que la de los colaboradores (cambio obligatorio en el primer ingreso, caducidad al final del día), que solo ve quien crea la cuenta. La de un Administrador creado pendiente por Recursos Humanos se genera al **habilitarlo** y solo la ve quien lo habilita; Recursos Humanos nunca la conoce ([ADR-012](../../adr/ADR-012-initial-access-provisioning-port.es.md)).
* Recursos Humanos y Administrador trabajan desde una **interfaz web** (RF-12).
* El alta registra, todos obligatorios: **nombre de usuario**, **nombres**, **apellidos**, **correo corporativo**, **número de empleado** y **cargo**. El nombre de usuario lo define Recursos Humanos, es independiente del correo y es con el que el colaborador inicia sesión en la app (RF-10).
* El nombre de usuario, el correo corporativo y el número de empleado no se repiten entre colaboradores, sin distinguir mayúsculas ([ADR-021](../../adr/ADR-021-collaborator-onboarding.es.md)).
* Cómo se registra la foto que muestran el gafete y la ficha (RF-04, RF-06) se decide en un ADR propio, antes del caso de uso de verificación.
* Al dar de alta un colaborador, el sistema genera una **contraseña inicial aleatoria y distinta para cada uno**, que debe cambiar en su primer ingreso (RF-10).
* Si un colaborador olvida su contraseña, Recursos Humanos – Gestión puede **regenerarla**: se emite otra aleatoria con las mismas reglas y **se cierra la sesión del dispositivo** del colaborador.
* Toda contraseña generada (inicial o regenerada) **caduca al terminar el día** en que se generó (zona horaria configurada del sistema) si no se ha usado para definir una nueva.
* La entrega del acceso inicial se hace a través de un puerto, de modo que en una fase próxima pueda conectarse una cuenta de correo y enviarse al colaborador una invitación con la que cree su contraseña desde cero, sin contraseña generada ([ADR-012](../../adr/ADR-012-initial-access-provisioning-port.es.md)).
* Las altas, ediciones, cambios de estado, regeneraciones de contraseña y cambios de cuentas administrativas son eventos auditables (RF-09).

Decisiones relacionadas: [ADR-011](../../adr/ADR-011-angular-admin-web.es.md), [ADR-012](../../adr/ADR-012-initial-access-provisioning-port.es.md), [ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.es.md), [ADR-021](../../adr/ADR-021-collaborator-onboarding.es.md).

## RF-12: Acceso a la interfaz web, primer Administrador y recuperación

* El acceso a la interfaz web exige usuario y contraseña más un **segundo factor con llave de acceso (*passkey*)**, que puede estar guardada en un dispositivo Android, iOS o cualquier otro almacén de llaves de acceso (gestor de contraseñas, llave de seguridad física).
* Cada usuario puede registrar **varias llaves de acceso**. Un usuario administrativo sin llave registrada (nuevo, o con sus llaves restablecidas) debe registrarla en su siguiente ingreso, antes de usar cualquier función.
* **Código de servidor:** clave secreta definida en las variables de entorno o en la configuración privada del servidor. Si no está definida, ni el asistente ni la recuperación están disponibles. En el entregable mínimo, quien tenga acceso a esa configuración puede crear o habilitar un Administrador.
* **Primer Administrador:** mientras no exista ningún Administrador, la interfaz web muestra un asistente que pide el código de servidor, usuario, correo y contraseña, y registra la llave de acceso. En cuanto existe un Administrador, el asistente deja de estar disponible.
* **Recuperación de Administradores:** desactivada por defecto; solo se activa al poner en marcha el aplicativo con la opción correspondiente en su configuración. Con el código de servidor permite únicamente habilitar una cuenta de Administrador pendiente o registrar una llave nueva a un Administrador existente que conoce su contraseña.
* **Procedimiento ante un Administrador que desaparece:** Recursos Humanos – Gestión crea la cuenta del nuevo Administrador (pendiente); un Administrador habilitado la habilita o, si no queda ninguno disponible, alguien con acceso al servidor activa la recuperación y la habilita con el código.
* **Sesión web:** al iniciar sesión el usuario puede marcar **«Mantener sesión activa»**. Sin marcarla, la sesión termina al cerrar el navegador o tras un tiempo de inactividad (sugerido: 30 min); marcada, se mantiene mientras se use, hasta un máximo (sugerido: 30 días). Las acciones sensibles (crear o habilitar Administradores, restablecer llaves, regenerar contraseñas, cambiar roles) vuelven a pedir la llave de acceso si no se usó en los últimos minutos (sugerido: 5 min). Deshabilitar la cuenta, restablecer sus llaves, cambiar su rol o su contraseña cierra todas sus sesiones.

Decisiones relacionadas: [ADR-013](../../adr/ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.es.md), [ADR-015](../../adr/ADR-015-admin-web-session.es.md).

## RF-13: Verificación desde el navegador, sin la app

* Un cliente sin la app, o que no quiere instalarla, puede verificar al colaborador desde **cualquier navegador**: escaneando el QR (con la cámara de su teléfono, desde la propia página o con la webcam de un ordenador, p. ej. en una recepción) o **digitando el código** que el gafete muestra junto al QR. Las dos opciones están siempre disponibles en la misma pantalla.
* La web de verificación se puede abrir directamente o **incrustar** en la web pública de cada empresa (p. ej. una sección «Verificar colaborador»), solo en los sitios que el despliegue autorice. El sistema no mantiene esa web; cada empresa la integra con un fragmento HTML.
* **Un único código:** el QR contiene el mismo código que se muestra para digitar, con las mismas reglas de tiempo, caducidad y uso único (RF-04, RF-07). Usarlo, escaneándolo o digitándolo, lo consume.
* **Formato:** el código es siempre **alfanumérico** (letras y dígitos, sin caracteres especiales ni caracteres que se confundan, sin distinguir mayúsculas). Cada empresa configura si se permite la digitación manual y la longitud. Por defecto: digitación habilitada, **4 caracteres**. Sin digitación, el código es largo e imposible de adivinar, y solo se escanea.
* Si al cliente le queda poco tiempo para digitarlo, el colaborador puede refrescar el código (RF-04) para obtener uno con el intervalo completo.
* El servidor nunca guarda el código legible, solo un valor derivado que permite comprobarlo (RNF-SEG-05).
* La verificación web muestra la misma ficha que la app (RF-06), no exige inicio de sesión y la ubicación es opcional (RF-08).

Decisiones relacionadas: [ADR-010](../../adr/ADR-010-identifiers-and-qr-tokens.es.md), [ADR-016](../../adr/ADR-016-web-verification-and-manual-code.es.md).

## Fuera del alcance de esta historia

* Consulta de la bitácora de auditoría por el Administrador.
* Invitación por correo corporativo desde una cuenta configurada en el aplicativo (queda preparado el puerto, ADR-012).
* Credencial del dispositivo como alternativa a la biometría en Android (requiere módulo nativo, ADR-002).
* Llaves de acceso para iniciar sesión en la app móvil (requieren una librería nativa fuera de Expo Go, ADR-001).
* **Pendiente antes del paso a producción:** endurecer el código de servidor y el asistente del primer Administrador (un solo uso, caducidad, límite de intentos, protección frente a intrusos con acceso al servidor) ([ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.es.md)).
* Registro de una llave nueva tras un restablecimiento mediante invitación por correo. Hasta entonces, tras restablecer las llaves de un usuario, quien conozca su contraseña puede registrar la llave nueva: riesgo conocido y aceptado en esta fase.
* Aplicación iOS: el entregable mínimo es solo Android; la app se diseña con puertos de plataforma para implementar iOS después ([ADR-001](../../adr/ADR-001-mobile-app.es.md)).
* Lo indicado en RF-08 como evolución futura.

## Decisiones registradas

Respuestas del responsable de producto (2026-12-04; datos del colaborador, 2026-12-06; contraseñas e intentos de inicio de sesión, 2026-12-28). Cada fila recoge la decisión vigente de un tema; el detalle está en el RF o ADR citado.

| Tema | Decisión | Reflejada en |
| --- | --- | --- |
| Uso del token QR | Un solo uso. La consulta del cliente es un *comando* que consume el token. | RF-07 |
| Código anterior al emitir uno nuevo | Queda invalidado: solo hay un código válido por colaborador. | RF-04 |
| QR consumido | No se reemplaza automáticamente. El colaborador tiene un botón de refresco, que no se audita y está limitado para evitar abusos. | RF-04, RF-07 |
| Acceso del colaborador desde el dispositivo | Usuario y contraseña en el primer acceso; después, solo autenticación local. La sesión no expira. Un solo dispositivo por colaborador: iniciar sesión en otro o regenerar la contraseña cierra la sesión anterior. | RF-02, RF-10, ADR-002 |
| Autenticación local aceptada | Entregable mínimo: solo biometría de nivel 3. En una iteración posterior, con un módulo nativo, Android aceptará también la credencial del dispositivo con complejidad alta (sin patrones). iOS: solo biometría. | RF-02, ADR-002 |
| Llaves de acceso en la app móvil | No en el entregable mínimo, porque Expo Go no las soporta; quedan para una iteración posterior. | RF-10, ADR-002 |
| Credenciales iniciales | Contraseña aleatoria por colaborador, con cambio obligatorio en el primer ingreso. Un puerto permitirá más adelante enviar una invitación por correo. | RF-10, RF-11, ADR-012 |
| Contraseña olvidada | Recursos Humanos – Gestión la regenera. Las contraseñas generadas caducan el mismo día. | RF-10, RF-11 |
| Correo corporativo | Obligatorio en el alta. | RF-11 |
| Datos del colaborador | Nombre de usuario, nombres, apellidos, correo corporativo, número de empleado y cargo, todos obligatorios. Usuario, correo y número de empleado son únicos, sin distinguir mayúsculas. | RF-11, ADR-021 |
| Usuario del colaborador | Un nombre de usuario propio que define Recursos Humanos, independiente del correo y del número de empleado. | RF-10, RF-11, ADR-021 |
| Contraseñas elegidas por el usuario | De 12 a 128 caracteres, sin reglas de composición; se rechazan las contraseñas comunes. | RF-10, RF-11, RF-12, ADR-023 |
| Intentos fallidos de inicio de sesión | Límite por cuenta y por IP con espera progresiva, sin bloqueo permanente. | RF-10, RF-12, ADR-023 |
| Foto del colaborador | Su almacenamiento, formatos y carga se deciden en un ADR propio, antes del caso de uso de verificación. | RF-04, RF-06, RF-11 |
| Plataformas y herramientas móviles | Solo Android, con React Native + Expo y limitado a los módulos de Expo Go. Puertos de plataforma para añadir iOS después. | ADR-001 |
| Canal de Recursos Humanos y Administrador | Interfaz web en Angular 21 o superior. | RF-11, ADR-011 |
| Roles y permisos | Colaborador, Recursos Humanos – Consulta, Recursos Humanos – Gestión y Administrador, con los permisos de RF-11. Puede haber varios Administradores y siempre debe quedar uno habilitado; Recursos Humanos nunca habilita Administradores. Restablecer llaves las elimina y el Administrador no las ve. | RF-11 |
| Segundo factor en la web | Llave de acceso (*passkey*); se permiten varias por usuario. | RF-12, ADR-013 |
| Primer Administrador y recuperación | Asistente en la web mientras no existe ningún Administrador; recuperación desactivada por defecto. Ambos exigen el código de servidor de la configuración privada. Su endurecimiento queda pendiente antes de producción. | RF-12, ADR-014 |
| Código vigente al cerrar la sesión del dispositivo | Se borra de inmediato del almacén efímero. | RF-10, ADR-002, ADR-010 |
| Cambio de estado del colaborador | El estado se valida en cada renovación de código; al suspender o retirar se elimina la caché de estado del colaborador. | RF-07, RF-10, ADR-002 |
| Cliente sin la app o sin cámara | Verificación desde cualquier navegador, escaneando el QR (teléfono o webcam) o digitando un código corto que el servidor guarda solo como valor derivado. | RF-13, ADR-016 |
| Código del QR y código digitable | Un único código, con las mismas reglas de tiempo, caducidad y uso único. Rota cada 120 s y caduca 5 s después (configurables). | RF-04, RF-13, ADR-016 |
| Formato del código | Siempre alfanumérico, sin caracteres especiales. Cada empresa configura si hay digitación y la longitud. Por defecto, 4 caracteres. | RF-13, ADR-016 |
| Web de verificación | Ligera, en React, integrable por iframe en la web pública de cada empresa; el sistema no mantiene esas webs y se puede vender a cualquier empresa. | RF-13, ADR-016 |
| Contraseña inicial de cuentas administrativas | Aleatoria, con las mismas reglas que la de los colaboradores. La de un Administrador pendiente se genera al habilitarlo, nunca al crearlo. | RF-11, ADR-012 |
| Sesión de la interfaz web | «Mantener sesión activa» opcional, con tope absoluto; credencial en cookie HttpOnly con sesión en el servidor, revocable; las acciones sensibles vuelven a pedir la llave de acceso. | RF-12, ADR-015 |
| Eventos de auditoría del dispositivo | La app los envía a un endpoint del backend, fuera del núcleo, que los encola en RabbitMQ para que el *worker* los registre. | RF-09, ADR-004 |
| Refresco y temporizador de rotación | El refresco obtiene un código nuevo con vigencia completa y reinicia el temporizador de rotación. | RF-04, ADR-002 |
| Despliegue | Uno por empresa que compra el software; sin *multi-tenant*. | RF-13, ADR-016 |
| Comparación de la foto | La pantalla de resultado indica que hay que comparar la foto del servidor con la persona presente. | RF-06, RF-13, ADR-016 |

## Preguntas abiertas

No hay preguntas abiertas en este momento.
