# HU-001 · Criterios de aceptación

> Versión en inglés: [acceptance-criteria.en.md](acceptance-criteria.en.md) · Historia: [README.es.md](README.es.md)

Formato *Dado / Cuando / Entonces*. Los tiempos (rotación 120 s, caducidad 125 s, ventana 5 min) son los valores sugeridos por los RF y deben ser configurables; las pruebas usan un reloj controlado. No se incluyen criterios para las [preguntas abiertas](functional-requirements.es.md#preguntas-abiertas) aún sin respuesta. En el entregable mínimo los criterios de la app móvil se verifican **solo en Android** (ADR-001).

## Selección de modo

### CA-01: Elegir modo al iniciar (RF-01)
- **Dado** que la app se abre por primera vez en un dispositivo,
- **cuando** termina de cargar,
- **entonces** pide elegir entre **Cliente** y **Colaborador** antes de mostrar cualquier otra pantalla.

### CA-02: Recordar y cambiar el modo (RF-01)
- **Dado** que el usuario eligió un modo y pidió recordarlo,
- **cuando** vuelve a abrir la app,
- **entonces** entra directamente en ese modo, y puede cambiar al otro modo desde la propia app sin reinstalarla.

## Autenticación del colaborador

### CA-03: Primer acceso con usuario y contraseña (RF-10)
- **Dado** un colaborador activo dado de alta y un dispositivo donde nunca inició sesión,
- **cuando** introduce su usuario y contraseña correctos,
- **entonces** accede al modo Colaborador (si es su primer ingreso al sistema, tras cambiar la contraseña: CA-22) y la app habilita la autenticación local para los accesos siguientes.

### CA-04: Credenciales incorrectas (RF-10, RNF-SEG-03)
- **Dado** un usuario inexistente, una contraseña incorrecta o campos vacíos o solo con espacios,
- **cuando** intenta iniciar sesión,
- **entonces** se rechaza el acceso con el mismo mensaje en todos los casos (sin revelar si el usuario existe) y no se emite ningún QR.

### CA-05: Colaborador inactivo (RF-07, RF-10)
- **Dado** un colaborador suspendido o retirado,
- **cuando** inicia sesión o, con una sesión previa, solicita un código temporal,
- **entonces** el backend rechaza la solicitud y no emite ningún código.

### CA-06: Accesos posteriores con biometría de nivel 3 (RF-02, RF-10)
- **Dado** un colaborador con sesión vigente en un dispositivo con biometría de nivel 3,
- **cuando** abre la app en modo Colaborador,
- **entonces** se le pide biometría (no la contraseña) y, si la supera, ve su gafete.

### CA-07: Biometría débil rechazada (RF-02, RNF-SEG-02)
- **Dado** un dispositivo cuyo único método biométrico es débil (p. ej. desbloqueo facial 2D, clase 2 o inferior en Android),
- **cuando** el colaborador intenta autenticarse con biometría,
- **entonces** la app no acepta ese método y no muestra el gafete ni el QR (CA-24).

### CA-08: Bloqueo al volver a primer plano (RF-03)
- **Dado** un colaborador viendo su gafete,
- **cuando** la app pasa a segundo plano y vuelve a primer plano, sin importar cuánto tiempo haya pasado,
- **entonces** el gafete y el QR quedan ocultos y se exige autenticación local (biometría de nivel 3) antes de mostrarlos o reanudar la rotación.

### CA-22: Cambio obligatorio de la contraseña generada (RF-10, RF-11)
- **Dado** un colaborador con una contraseña generada por el sistema (inicial o regenerada),
- **cuando** inicia sesión por primera vez,
- **entonces** debe definir una contraseña nueva antes de ver su gafete, y la contraseña inicial deja de servir.

### CA-23: La sesión del dispositivo no expira (RF-10)
- **Dado** un colaborador que ya inició sesión en un dispositivo,
- **cuando** vuelve a abrir la app días después, o tras cerrarla o reiniciar el dispositivo,
- **entonces** no se le pide usuario ni contraseña, solo la autenticación local.

### CA-24: Android sin biometría de nivel 3 (RF-02, ADR-002)
- **Dado** un dispositivo Android sin biometría de nivel 3 configurada,
- **cuando** el colaborador intenta entrar al modo Colaborador,
- **entonces** el modo no está disponible, la app no ofrece PIN, patrón ni contraseña como alternativa y explica el motivo y qué necesita el dispositivo.

## Gafete y QR

### CA-09: Gafete con QR opaco (RF-04, RNF-SEG-01)
- **Dado** un colaborador activo autenticado en primer plano,
- **cuando** se muestra el gafete,
- **entonces** ve su foto, nombre, apellido y datos mínimos junto a un QR cuyo contenido es solo un código opaco, sin datos personales legibles.

### CA-10: Rotación del QR (RF-04)
- **Dado** el gafete visible en primer plano dentro de la ventana permitida,
- **cuando** pasan 120 s,
- **entonces** el código (en el QR y el digitable) se reemplaza por uno nuevo; cada código expira a los 125 s de emitirse, y las rotaciones automáticas no generan eventos de auditoría.

### CA-11: Fin de la ventana continua (RF-05)
- **Dado** que el colaborador se autenticó y el gafete lleva 5 min en primer plano,
- **cuando** se cumple ese tiempo,
- **entonces** la rotación se detiene, el QR se oculta y se exige autenticación local para continuar.

### CA-27: Emitir un código invalida el anterior (RF-04)
- **Dado** un QR vigente y no consumido,
- **cuando** el colaborador lo refresca o la app lo rota,
- **entonces** escanear o digitar el código anterior se rechaza aunque no haya caducado, y el nuevo se verifica correctamente.

### CA-25: Refresco manual del QR (RF-04, RF-07)
- **Dado** el gafete desbloqueado dentro de la ventana de 5 min, cuyo QR acaba de ser consumido por un cliente,
- **cuando** el colaborador no hace nada,
- **entonces** el QR no se reemplaza hasta la siguiente rotación; y **cuando** pulsa el botón de refresco, se muestra de inmediato un código nuevo con vigencia completa, la siguiente rotación automática ocurre un intervalo completo (120 s) después del refresco y la ventana de 5 min no se extiende.

### CA-29: Límite de refresco (RF-04)
- **Dado** que se emitió un código para el colaborador hace menos de 10 s,
- **cuando** pide otro refresco (desde la app o llamando directamente a la API),
- **entonces** el backend lo rechaza sin emitir código, la app mantiene el botón deshabilitado hasta que se cumple el intervalo, y ni el refresco ni el rechazo generan eventos de auditoría.

## Verificación por el cliente

### CA-12: Verificación exitosa sin inicio de sesión (RF-06, RNF-SEG-01, RNF-PRI-01, RNF-UX-01)
- **Dado** un QR vigente y no consumido de un colaborador activo,
- **cuando** un cliente, sin iniciar sesión, lo escanea en modo Cliente,
- **entonces** ve la ficha que devuelve el backend: foto, nombre, apellido, datos mínimos de identificación y sello de verificación, y nada más.

### CA-13: Código de un solo uso (RF-07)
- **Dado** un QR que ya se escaneó una vez,
- **cuando** este u otro cliente lo vuelve a escanear o lo digita, aunque no haya caducado,
- **entonces** la verificación se rechaza y no se muestra ningún dato del colaborador.

### CA-14: Código expirado o captura de pantalla (RF-07)
- **Dado** un código emitido hace más de 125 s (por ejemplo, una captura compartida),
- **cuando** se escanea,
- **entonces** la verificación se rechaza y no se muestra ningún dato del colaborador.

### CA-15: Colaborador desactivado después de emitir el código (RF-07)
- **Dado** un QR vigente cuyo colaborador fue suspendido o retirado después de la emisión,
- **cuando** se escanea,
- **entonces** la verificación se rechaza.

### CA-16: Ubicación opcional (RF-08, RNF-PRI-01)
- **Dado** un cliente que niega el permiso de ubicación,
- **cuando** escanea un QR válido,
- **entonces** la verificación se completa igual que con permiso; si concede el permiso, la ubicación se adjunta como contexto de la verificación.

## Auditoría

### CA-17: Eventos auditados en dos niveles (RF-09)
- **Dado** un inicio de sesión, un bloqueo, una verificación (exitosa o rechazada), un alta o un cambio de estado de colaborador,
- **cuando** ocurre,
- **entonces** se publica un evento con `event_id` y queda un registro liviano en PostgreSQL y uno detallado en el archivo inmutable de objetos, ambos con el mismo `event_id`.

### CA-18: La auditoría no bloquea (RF-09, RNF-RND-01)
- **Dado** que RabbitMQ o un consumidor de auditoría no está disponible,
- **cuando** un cliente verifica un QR válido,
- **entonces** la verificación responde con normalidad y sin aumento apreciable de latencia.

## Gestión de colaboradores

### CA-19: Alta por personal autorizado (RF-11)
- **Dado** un usuario autenticado con rol Administrador o Recursos Humanos – Gestión,
- **cuando** da de alta un colaborador con datos válidos,
- **entonces**, desde la interfaz web, el colaborador queda registrado como activo, Recursos Humanos ve su contraseña inicial aleatoria, el colaborador puede iniciar sesión (CA-03, CA-22) y el alta queda auditada (CA-17), sin que la contraseña aparezca en logs ni en la auditoría.

### CA-28: Contraseñas iniciales aleatorias (RF-11, ADR-012)
- **Dado** dos colaboradores dados de alta,
- **cuando** se comparan sus contraseñas iniciales,
- **entonces** son distintas, ninguna sigue un patrón predecible y ambas cumplen la política de contraseñas.

### CA-30: Regenerar una contraseña olvidada (RF-11)
- **Dado** un colaborador que olvidó su contraseña,
- **cuando** Recursos Humanos – Gestión la regenera desde la interfaz web,
- **entonces** se muestra una contraseña aleatoria nueva, la anterior deja de servir, se cierra la sesión del dispositivo del colaborador (que vuelve a la pantalla de inicio de sesión y ya no puede emitir códigos), el colaborador debe cambiarla al ingresar (CA-22) y la acción queda auditada sin la contraseña.

### CA-31: Caducidad de contraseñas generadas (RF-11)
- **Dado** una contraseña generada (inicial o regenerada) que no se usó,
- **cuando** el colaborador intenta ingresar con ella después del fin del día en que se generó,
- **entonces** el ingreso se rechaza y Recursos Humanos debe regenerarla.

### CA-20: Acceso administrativo restringido (RF-11)
- **Dado** una solicitud de alta sin autenticación, o de un usuario autenticado sin rol Administrador ni Recursos Humanos – Gestión (por ejemplo, un colaborador o Recursos Humanos – Consulta),
- **cuando** se envía,
- **entonces** se rechaza (`401` sin autenticación, `403` sin el rol) y no se registra ningún colaborador. Un colaborador tampoco puede iniciar sesión en la interfaz web.

### CA-21: Datos de alta inválidos (RF-11, RNF-SEG-03)
- **Dado** un Administrador o Recursos Humanos – Gestión autenticado,
- **cuando** envía un alta con campos obligatorios vacíos (nombre de usuario, nombres, apellidos, correo corporativo, número de empleado o cargo), solo con espacios, fuera de los límites de longitud, con un correo, un nombre de usuario o un número de empleado con formato inválido, o con propiedades no previstas,
- **entonces** se rechaza con `400` y la lista de todos los errores, y no se registra nada.

### CA-63: Datos únicos del colaborador (RF-11)
- **Dado** un colaborador registrado,
- **cuando** un Administrador o Recursos Humanos – Gestión da de alta otro con el mismo nombre de usuario, correo corporativo o número de empleado, aunque cambien las mayúsculas,
- **entonces** se rechaza con `409` indicando el dato repetido y no se registra nada; **y si** dos altas con el mismo dato llegan a la vez, solo una queda registrada.

### CA-26: Edición y cambio de estado (RF-11, RF-07)
- **Dado** un Administrador o Recursos Humanos – Gestión autenticado en la interfaz web,
- **cuando** edita los datos de un colaborador o lo suspende o retira,
- **entonces** el cambio queda guardado y auditado (CA-17); si lo suspendió o retiró, a partir de ese momento no se emiten nuevos códigos para él (CA-05) y sus códigos vigentes se rechazan al escanearse (CA-15).

## Acceso a la interfaz web

### CA-32: Segundo factor obligatorio (RF-12, ADR-013)
- **Dado** un usuario administrativo (cualquier rol de Recursos Humanos o Administrador) con llave de acceso registrada,
- **cuando** ingresa usuario y contraseña correctos,
- **entonces** debe completar la verificación con su llave de acceso antes de acceder; sin ella, o con una llave de otro usuario o de otro dominio, el acceso se rechaza.

### CA-33: Registro de la llave en el primer ingreso (RF-12)
- **Dado** un usuario administrativo sin llave de acceso registrada,
- **cuando** ingresa por primera vez,
- **entonces** debe registrar una llave antes de usar cualquier función de la interfaz.

### CA-34: Asistente del primer Administrador (RF-12)
- **Dado** un sistema recién desplegado sin ningún Administrador,
- **cuando** se abre la interfaz web,
- **entonces** se muestra un asistente que pide el código de servidor, usuario, correo y contraseña y registra la llave de acceso; con el código correcto, al terminar existe exactamente un Administrador y el asistente deja de estar disponible; **y si** dos envíos correctos llegan a la vez, solo uno crea el Administrador y el otro recibe `409` (ADR-014 §6).

### CA-36: Código de servidor inválido (RF-12)
- **Dado** el asistente del primer Administrador,
- **cuando** se envía sin código o con un código incorrecto, o el servidor no tiene código configurado,
- **entonces** no se crea ninguna cuenta y el código nunca aparece en respuestas HTTP ni en logs. (Un solo uso, caducidad y límite de intentos: pendientes antes de producción, ADR-014.)

### CA-35: El asistente no vuelve a estar disponible (RF-12)
- **Dado** que ya existe al menos un Administrador,
- **cuando** alguien intenta abrir el asistente o llamar a su API,
- **entonces** la solicitud se rechaza y no se crea ninguna cuenta.

### CA-37: Varias llaves de acceso (RF-12)
- **Dado** un usuario administrativo autenticado,
- **cuando** registra una segunda llave de acceso,
- **entonces** puede entrar con cualquiera de las dos.

## Cuentas administrativas

### CA-38: Lista de usuarios administrativos (RF-11)
- **Dado** un Administrador o Recursos Humanos – Gestión autenticado,
- **cuando** abre la lista de cuentas administrativas,
- **entonces** ve los usuarios administrativos con sus roles, incluidos los Administradores. Para Recursos Humanos – Consulta la lista no existe en la interfaz y la API responde `403`.

### CA-39: Alta de cuentas administrativas (RF-11)
- **Dado** un Administrador autenticado,
- **cuando** registra una cuenta de Recursos Humanos – Consulta, Recursos Humanos – Gestión u otro Administrador,
- **entonces** la cuenta queda creada con ese rol, el Administrador ve una única vez su contraseña inicial aleatoria (que debe cambiarse en el primer ingreso y caduca al final del día, como en CA-22 y CA-31), debe registrar su llave de acceso en el primer ingreso (CA-33) y el alta queda auditada sin la contraseña.

### CA-40: Último Administrador (RF-11)
- **Dado** un único Administrador activo,
- **cuando** se intenta quitarle el rol o desactivarlo,
- **entonces** la operación se rechaza.

### CA-41: Recursos Humanos – Consulta solo lee (RF-11)
- **Dado** un usuario con rol Recursos Humanos – Consulta,
- **cuando** consulta colaboradores, o intenta crear, editar, suspender, retirar, regenerar una contraseña o ver cuentas administrativas (desde la interfaz o llamando a la API),
- **entonces** la consulta funciona y todo lo demás se rechaza con `403`; la interfaz no muestra esas acciones.

## Dispositivo del colaborador

### CA-42: Retirado
Las llaves de acceso en la app móvil quedaron fuera del entregable mínimo ([ADR-001](../../adr/ADR-001-mobile-app.es.md)). El identificador no se reutiliza.

### CA-43: Un solo dispositivo por colaborador (RF-10, ADR-002)
- **Dado** un colaborador con sesión abierta en el dispositivo A,
- **cuando** inicia sesión en el dispositivo B,
- **entonces** la sesión de A se cierra automáticamente: A vuelve a la pantalla de inicio de sesión en su siguiente llamada, no puede emitir códigos, y los códigos que A haya emitido se rechazan.

## Habilitación y recuperación de Administradores

### CA-44: Recursos Humanos – Gestión crea cuentas de Recursos Humanos (RF-11)
- **Dado** un usuario Recursos Humanos – Gestión autenticado,
- **cuando** crea una cuenta de Recursos Humanos – Consulta o Recursos Humanos – Gestión, o habilita o deshabilita una cuenta de Recursos Humanos,
- **entonces** el cambio se aplica (una cuenta nueva queda habilitada con ese rol y quien la crea ve una única vez su contraseña inicial aleatoria) y queda auditado sin la contraseña.

### CA-45: Administrador creado por Recursos Humanos queda pendiente (RF-11)
- **Dado** un usuario Recursos Humanos – Gestión autenticado,
- **cuando** crea una cuenta de Administrador,
- **entonces** queda **pendiente de habilitación**: no tiene contraseña (Recursos Humanos no recibe ninguna), no puede iniciar sesión, y cualquier intento de Recursos Humanos de habilitarla o de reactivar un Administrador deshabilitado (desde la interfaz o la API) se rechaza con `403`.

### CA-46: Recursos Humanos – Gestión deshabilita un Administrador (RF-11)
- **Dado** dos Administradores habilitados,
- **cuando** Recursos Humanos – Gestión deshabilita a uno,
- **entonces** esa cuenta deja de poder iniciar sesión y el cambio queda auditado; un intento posterior de deshabilitar al último Administrador habilitado se rechaza (CA-40).

### CA-47: Un Administrador habilita a otro (RF-11)
- **Dado** un Administrador habilitado y una cuenta de Administrador pendiente o deshabilitada,
- **cuando** la habilita,
- **entonces** esa cuenta puede iniciar sesión (registrando su llave de acceso en el primer ingreso, CA-33) y el cambio queda auditado. Si estaba pendiente, en ese momento se genera su contraseña inicial aleatoria y solo la ve el Administrador que la habilita.

### CA-48: Recuperación desactivada por defecto (RF-12, ADR-014)
- **Dado** un servidor sin la recuperación activada en su configuración,
- **cuando** alguien llama a las rutas de recuperación,
- **entonces** responden `404` y no se acepta ningún código.

### CA-49: Recuperación con código de servidor (RF-12, ADR-014)
- **Dado** la recuperación activada y una cuenta de Administrador pendiente, o un Administrador que conoce su contraseña pero perdió sus llaves,
- **cuando** se envía el código de servidor vigente,
- **entonces** se habilita la cuenta pendiente (mostrando su contraseña inicial aleatoria solo en esa respuesta) o se registra la llave nueva, y la acción queda auditada. La recuperación no permite crear usuarios ni cambiar roles.

### CA-50: Retirado
Se refería al **código de servidor** del asistente del primer Administrador y de la recuperación, no a los códigos QR. Su rechazo cuando está caducado o reutilizado queda pendiente antes de producción ([ADR-014](../../adr/ADR-014-admin-setup-and-recovery-code.es.md)). El identificador no se reutiliza. Los códigos QR caducados, ya usados o reemplazados **siempre** se rechazan: CA-13, CA-14 y CA-27 siguen vigentes.

### CA-51: Restablecer las llaves de otro usuario administrativo (RF-11)
- **Dado** un Administrador habilitado y otro usuario administrativo con llaves registradas,
- **cuando** el Administrador restablece sus llaves,
- **entonces** las llaves del usuario se eliminan, el usuario debe registrar una nueva en su siguiente ingreso (CA-33), el Administrador no ve ni recibe ninguna llave, y la acción queda auditada. Recursos Humanos no puede hacerlo (`403`).

## Separación de API pública y administrativa

### CA-52: Las rutas administrativas no existen en la API pública (RNF-SEG-04, ADR-009)
- **Dado** la API pública en ejecución,
- **cuando** se llama a cualquier ruta administrativa (gestión de colaboradores o cuentas, asistente del primer Administrador, recuperación), con o sin credenciales válidas,
- **entonces** responde `404`, igual que ante una ruta inexistente, y su contrato OpenAPI no incluye ninguna de esas rutas.

### CA-53: Las credenciales de una API no sirven en la otra (RNF-SEG-04, ADR-009)
- **Dado** una credencial válida de dispositivo de colaborador y una sesión administrativa válida,
- **cuando** se usa la credencial de dispositivo en la API administrativa o la sesión administrativa en la API pública,
- **entonces** se rechaza con `401`.

## Eventos del dispositivo

### CA-54: Auditoría de eventos locales del dispositivo (RF-09, ADR-004)
- **Dado** un colaborador que se autentica localmente, falla la autenticación local o cuyo gafete se bloquea (al volver a primer plano o al terminar la ventana de 5 min),
- **cuando** la app tiene conexión, inmediatamente o más tarde si no la tenía,
- **entonces** el evento queda registrado en los dos niveles con su `event_id`, con el colaborador y la sesión tomados de la credencial aunque el cuerpo declare otros; el colaborador nunca espera al envío, y reenviar el mismo evento no duplica el registro.

## Sesión de la interfaz web

### CA-55: Duración de la sesión web (RF-12, ADR-015)
- **Dado** un usuario administrativo que completó usuario, contraseña y llave de acceso,
- **cuando** no marcó «Mantener sesión activa» y cierra el navegador o pasa el tiempo de inactividad, o la marcó y se alcanza el tope absoluto,
- **entonces** la siguiente petición responde `401` y debe iniciar sesión de nuevo; mientras tanto, la credencial solo está en una cookie que el JavaScript de la página no puede leer.

### CA-56: Reautenticación y revocación (RF-12, ADR-015)
- **Dado** un usuario administrativo con sesión abierta que no usó su llave de acceso en los últimos 5 min,
- **cuando** intenta una acción sensible (crear o habilitar un Administrador, restablecer llaves, regenerar una contraseña, cambiar un rol),
- **entonces** se le pide la llave antes de ejecutarla; y **cuando** su cuenta se deshabilita o se restablecen sus llaves, todas sus sesiones abiertas responden `401` en la siguiente petición.

## Verificación desde el navegador

### CA-57: Escanear el QR sin la app (RF-13)
- **Dado** un cliente sin la app y un QR vigente de un colaborador activo,
- **cuando** lo escanea con la cámara de su teléfono o desde la web de verificación,
- **entonces** ve en el navegador, sin iniciar sesión, la misma ficha que en CA-12, y el código no queda escrito en ningún log del servidor.

### CA-58: Digitar el código (RF-13)
- **Dado** un gafete que muestra un código vigente junto a su QR,
- **cuando** el cliente lo digita en la web de verificación (en mayúsculas o minúsculas, con o sin guion),
- **entonces** ve la ficha del colaborador y el código queda consumido: escanear después el QR, que contiene el mismo código, se rechaza, y al revés. Un código expirado, ya usado o reemplazado se rechaza igual que en CA-13, CA-14 y CA-27.

### CA-59: Intentos de adivinar códigos (RF-13, RNF-SEG-05)
- **Dado** un mismo origen que envía códigos incorrectos,
- **cuando** supera el límite configurado de intentos,
- **entonces** sus siguientes verificaciones por código se rechazan con `429` sin consultar ningún código; antes del límite, todos los rechazos tienen la misma respuesta, y el almacén nunca contiene el código legible.

### CA-60: Formato del código configurable por la empresa (RF-13, RNF-SEG-05)
- **Dado** un despliegue sin configuración de formato,
- **cuando** se emite un código,
- **entonces** tiene 4 caracteres alfanuméricos sin caracteres especiales, el gafete lo muestra bajo el QR con su tiempo restante y el servidor registra al arrancar un aviso de que la longitud está por debajo de la recomendada para producción; **y dado** que la empresa configura otra longitud, los códigos siguientes la usan; **y dado** que deshabilita la digitación, los códigos siguientes son largos, el gafete muestra solo el QR y la web de verificación solo ofrece escanear.

### CA-61: Web de verificación incrustada (RF-13)
- **Dado** un despliegue que autoriza la web pública de la empresa como origen permitido,
- **cuando** esa web incrusta la web de verificación por iframe, con permiso de cámara, en un ordenador con webcam,
- **entonces** el cliente puede escanear el QR o digitar el código desde el iframe; y si otro sitio no autorizado intenta incrustarla, el navegador no la muestra.

### CA-62: Indicación para comparar la foto (RF-06, RF-13, RNF-UX-01)
- **Dado** una verificación correcta, en el modo Cliente de la app o en la web de verificación,
- **cuando** se muestra la ficha del colaborador,
- **entonces** junto a la foto devuelta por el servidor aparece, siempre visible, una indicación para comparar esa foto con la persona presente (texto configurable por despliegue, que no se puede ocultar).
