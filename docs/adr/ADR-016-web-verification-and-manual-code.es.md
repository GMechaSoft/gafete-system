# ADR-016: Verificación desde el navegador: web ligera en React, integrable por iframe, y un único código configurable

> Versión en inglés: [ADR-016-web-verification-and-manual-code.en.md](ADR-016-web-verification-and-manual-code.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** HU-001 (RF-04, RF-05, RF-06, RF-07, RF-08, RF-13), RNF-SEG-01, RNF-SEG-05, RNF-UX-01, [ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md), [ADR-005](ADR-005-progressive-extensibility.es.md), [ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-010](ADR-010-identifiers-and-qr-tokens.es.md)

## Contexto

- Un cliente puede no tener la app, no querer instalarla o no tener cámara (RF-13). Tiene que poder verificar desde cualquier navegador, escaneando el QR o digitando el código.
- El software se puede vender a distintas empresas. Cada una querrá ofrecer la verificación en su propia web pública (p. ej. una sección «Verificar colaborador»), que no mantenemos ni controlamos, y cada una tendrá su propio nivel de exigencia de seguridad.
- La recepción de un cliente puede tener un ordenador con webcam: allí también se puede escanear el QR.
- Mantener dos códigos por emisión (uno largo en el QR y uno corto para digitar) no añade protección contra la adivinación: un atacante siempre usa el camino más débil, que es el código digitable. Solo duplica reglas, tiempos y claves.
- Un código digitable tiene poca entropía, y eso trae dos riesgos:
  - **Adivinación en línea:** con *N* códigos vigentes en un espacio de *S* valores, cada intento acierta con probabilidad *N/S*. Un acierto muestra la ficha de un colaborador cualquiera y consume su código.
- **Modelo de amenaza:** la verificación es presencial. La recepción escanea o digita el código y compara la foto y los datos que devuelve el servidor con la persona que tiene delante (y con lo que muestra su móvil, que por sí solo no es fiable). Por eso adivinar un código **no permite suplantar** a nadie: el acierto corresponde a un colaborador al azar, cuya foto no coincide con la del impostor, y el código no se puede reutilizar. Los riesgos que quedan son dos:
  - **Exposición de datos:** quien adivina ve el nombre y la foto de algún colaborador (RNF-PRI-01).
  - **Molestia:** el código adivinado queda consumido, y si su dueño está verificándose en ese momento, debe refrescarlo.
  - **Inversión fuera de línea:** si se guarda un SHA-256 simple de un código corto, cualquiera con un volcado de Redis lo recupera probando todos los valores en segundos.
- Hash no es cifrado: no hace falta recuperar el valor, solo comprobarlo. Para un código corto, el hash debe llevar una clave secreta (HMAC) que no esté en Redis.

## Decisión

1. **Web de verificación ligera en React:** `apps/verify-web`, una SPA con React + Vite, sin renderizado en servidor, pública y separada de la web administrativa (que solo vive en la red interna, [ADR-009](ADR-009-backend-architecture.es.md)). Solo importa `@gafete/contracts`. No tiene inicio de sesión ni cookies. Una sola pantalla ofrece **escanear** y, si la digitación está habilitada, **digitar**. La ubicación es opcional (Geolocation API del navegador, [ADR-005](ADR-005-progressive-extensibility.es.md)).
2. **Integración en webs ajenas mediante iframe:**
   - La empresa pega en su web un fragmento como `<iframe src="https://<dominio-de-verificación>/embed" allow="camera; geolocation">`. Ni nuestro código se ejecuta en su página ni el suyo en la nuestra.
   - **Orígenes permitidos por configuración del despliegue**, mediante `Content-Security-Policy: frame-ancestors <lista>`. Fuera de esa lista, el navegador no muestra el iframe, lo que protege contra *clickjacking*. Sin lista configurada, la web solo se abre directamente.
   - Las llamadas a la API salen del origen de `verify-web`, nunca de la web anfitriona: la API pública solo admite ese origen por CORS.
   - Dentro del iframe, la cámara y la ubicación solo funcionan si la web anfitriona usa HTTPS e incluye el atributo `allow`. Si no, la página ofrece digitar el código.
   - Logo, colores y textos son configurables por despliegue. **Cada empresa que compra el software tiene su propio despliegue** (backend, bases de datos, web de verificación y configuración); no hay *multi-tenant*.
3. **Un único código por emisión:** el mismo valor aparece en el QR y, si la digitación está habilitada, escrito debajo. El QR contiene la URL `https://<dominio-de-verificación>/v#<código>`.
   - La cámara nativa de cualquier teléfono abre la web directamente. La app móvil reconoce el mismo formato y extrae el código.
   - El código va en el **fragmento** (`#`): el navegador no lo envía al servidor, así que no queda en logs de nginx ni en la cabecera `Referer`. La página lo lee, lo borra de la barra de direcciones (`history.replaceState`) y lo envía por `POST`.
4. **Formato configurable por cada empresa** (configuración del despliegue, validada al arrancar):

   | Opción | Valores | Por defecto |
   | --- | --- | --- |
   | Digitación manual | habilitada / deshabilitada | habilitada |
   | Longitud (solo con digitación) | de 4 a 12 caracteres | **4** |

   - **Alfabeto: siempre alfanumérico**, Crockford Base32 (dígitos y letras, sin `I`, `L`, `O` ni `U`; no distingue mayúsculas; el guion de agrupación es opcional). 32 símbolos, 5 bits por carácter. No es configurable: ni solo numérico (el espacio se queda pequeño para muchos colaboradores a la vez) ni caracteres especiales (aportan poca entropía, se escriben mal en el móvil y algunos rompen la URL). Para más seguridad se sube la longitud.
   - Con la digitación **deshabilitada**, nadie escribe el código, así que se usan 32 bytes aleatorios en base64url: imposible de adivinar, y la web solo ofrece escanear.
   - Se genera siempre con CSPRNG y debe ser único entre los códigos vigentes (`SET NX`, con reintento). El espacio debe ser muy superior al número de colaboradores con el gafete abierto a la vez: con 4 caracteres hay unos 10⁶ valores. Si los reintentos crecen, se registra un aviso.
   - Al arrancar se registra un aviso `WARN` si la longitud configurada es menor de 6 caracteres, para que la empresa decida conscientemente sobre la exposición de datos (§8).
5. **Tiempos unificados:** el código rota cada *R* segundos y su TTL es *R* + **5 s** de margen. *R* es configurable (por defecto **120 s**, con lo que el TTL es de 125 s). Como emitir un código invalida el anterior ([ADR-010](ADR-010-identifiers-and-qr-tokens.es.md) §6), el margen solo actúa si la app no llega a rotarlo (p. ej. sin conexión). La app muestra el tiempo restante; si el cliente va a digitarlo y queda poco, el colaborador pulsa refrescar (RF-04) y obtiene un código con el intervalo completo. El límite de 10 s entre emisiones y la ventana de 5 min ([ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md)) no cambian.
6. **Almacenamiento:** clave `badge-code:<HMAC-SHA256(pepper, código normalizado)>`. El *pepper* es un secreto de la configuración privada, nunca de Redis, validado al arrancar. El puntero `badge-current` guarda el hash del código vigente ([ADR-010](ADR-010-identifiers-and-qr-tokens.es.md) §6).
7. **Mismas reglas para escanear y digitar:** el endpoint de verificación recibe `{ code }` y el contexto opcional. Un solo uso, estado del colaborador comprobado y **la misma respuesta pública para cualquier rechazo** ([ADR-008](ADR-008-error-taxonomy-and-http-mapping.es.md) §4).
8. **Protección contra adivinación** (RNF-SEG-05), siempre activa:
   - **Límite de fallos por IP** (sugerido: 5 por minuto) con bloqueo progresivo: cada bloqueo dura el doble que el anterior, hasta 1 h, con `429`. Solo cuentan los fallos, para que una recepción detrás de una IP compartida no se bloquee por verificaciones correctas.
   - **Alerta global** cuando la tasa total de fallos supera un umbral.
   - **Salida de emergencia:** deshabilitar la digitación en la configuración. Desde la siguiente rotación todos los códigos son largos y solo se escanean.
   - Los fallos se auditan de forma agregada (contador por IP y ventana), sin el código intentado.
   - Intentos necesarios para tener ~50 % de probabilidad de acertar **algún** código, con 100 colaboradores mostrando su gafete a la vez, y tiempo para lograrlo **desde una sola IP** con el límite de 5 fallos por minuto (sin contar el bloqueo progresivo, que lo alarga mucho más):

     | Longitud | Espacio | Intentos (~50 %) | Una sola IP |
     | --- | --- | --- | --- |
     | 4 caracteres (por defecto) | ~10⁶ | ~7 000 | ~1 día |
     | 5 caracteres | ~3 × 10⁷ | ~230 000 | ~1 mes |
     | 6 caracteres (recomendado en producción) | ~10⁹ | ~7 millones | ~3 años |
     | 8 caracteres | ~10¹² | ~7 600 millones | miles de años |
     | Digitación deshabilitada | 2²⁵⁶ | inviable | inviable |

     Con varias IP el tiempo se divide entre ellas. La tabla mide la exposición de datos y la molestia, no la suplantación, que la comparación presencial impide con cualquier longitud. Por eso 4 caracteres es un valor por defecto razonable; se recomiendan 6 o más donde exponer el nombre y la foto de algún colaborador no sea aceptable.

9. **Indicación en pantalla para la recepción:** toda pantalla que muestre la ficha verificada (modo Cliente de la app y web de verificación) incluye una indicación visible del tipo «Compare esta foto con la persona que tiene delante», junto a la foto devuelta por el servidor. El texto es configurable por despliegue, pero no se puede ocultar.

## Alternativas descartadas

- **Un despliegue para varias empresas (*multi-tenant*):** cada empresa compra y opera su propia instalación, y aislar datos, configuración y marca entre empresas añadiría complejidad sin necesidad.

- **Dos códigos por emisión** (largo en el QR, corto para digitar): duplica reglas y claves sin mejorar la resistencia a la adivinación, que la marca el código corto.
- **Angular para la web de verificación:** demasiado pesado para una sola pantalla pensada para incrustarse en webs ajenas.
- **Un componente JS que se ejecute directamente en la web anfitriona, sin iframe:** nuestro código correría junto a los scripts de la empresa, y la llamada a la API saldría de su origen.
- **Código solo numérico:** con 4 dígitos solo hay 10⁴ valores, que se agotan con muchos colaboradores a la vez y se adivinan en minutos.
- **Caracteres especiales en el alfabeto:** añadir 8 especiales sube la entropía ~6 % por carácter, mientras que un carácter más la multiplica por 32; además se escriben mal en el móvil, algunos se confunden al leer y otros rompen la URL del QR.
- **Una longitud fija para todas las empresas:** cada empresa tiene un nivel de exigencia distinto; el formato es configuración, y el aviso al arrancar y la tabla de riesgo documentan las consecuencias.
- **SHA-256 sin clave:** un código corto se invierte por fuerza bruta a partir de un volcado de Redis.
- **Cifrado reversible:** no hace falta recuperar el código, y añade una clave que proteger sin ganar nada sobre HMAC.
- **Código en la ruta o en la consulta de la URL:** quedaría en logs del servidor, de proxies y en el historial con más facilidad que en el fragmento.

## Consecuencias

- Una sola regla para escanear y digitar: un solo código, una sola clave, una sola caducidad y una sola forma de consumirlo.
- Cualquier persona con un navegador puede verificar, con o sin cámara, desde el teléfono o desde un ordenador con webcam, sin instalar nada. Cada empresa lo integra en su web con un fragmento HTML.
- La seguridad del código la decide cada empresa con su configuración. Con el valor por defecto (4 caracteres), quien lo intente con muchas IP puede llegar a ver el nombre y la foto de algún colaborador en horas, pero no a suplantarlo. Lo frenan el bloqueo progresivo, la alerta y la salida de emergencia, pero no lo impiden.
- Un código rota más despacio que el antiguo QR de 30 s, así que una captura de pantalla vale hasta *R* + 5 s (125 s con el valor por defecto). Sigue siendo de un solo uso, y la ficha muestra la foto real del colaborador.
- Hay un ejecutable público más que desplegar, con su dominio y certificado, y una lista de orígenes permitidos que configurar por empresa.
- La web de verificación usa React, igual que la app móvil (React Native), aunque no comparten componentes.
- El *pepper* es un secreto más; si se rota, los códigos vigentes dejan de validar (como mucho *R* + 5 s de impacto).
