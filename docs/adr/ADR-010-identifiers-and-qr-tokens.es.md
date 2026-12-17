# ADR-010: Identificadores de entidades (UUIDv7) y códigos de verificación opacos

> Versión en inglés: [ADR-010-identifiers-and-qr-tokens.en.md](ADR-010-identifiers-and-qr-tokens.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-05 · **Relacionado:** RNF-SEG-01, RNF-PRI-01, RF-04, RF-07, RF-13, ADR-003, [ADR-016](ADR-016-web-verification-and-manual-code.es.md), [ADR-021](ADR-021-collaborator-onboarding.es.md), [reference-projects](../architecture/reference-projects.es.md) #10

## Contexto

- finance-app usa `Guid` asignado por la persistencia (UUIDv7 en PostgreSQL): no colisiona entre fuentes, indexa bien y no revela volumen.
- tareas-webapi usa enteros `serial`: enumerables y reveladores del tamaño de la base.
- El QR de gafete-system no debe exponer datos personales ni ser adivinable. Un UUIDv7 contiene la marca de tiempo y menos entropía aleatoria (74 bits): sirve como id, no como secreto.

## Decisión

1. **Entidades** (colaborador, eventos de auditoría): UUIDv7, generado por la aplicación con `crypto.randomUUIDv7()` de Node detrás del puerto `IdGenerator`, al crear el agregado o el evento (`event_id`), antes de guardar o publicar ([ADR-021](ADR-021-collaborator-onboarding.es.md) §3). Nunca enteros autoincrementales en la API.
2. **Código de verificación:** un único código por emisión, el mismo en el QR y en el valor digitable. Es un secreto portador, no un identificador, y se genera con un CSPRNG (`crypto.randomInt` / `crypto.randomBytes`). Su formato lo configura cada empresa ([ADR-016](ADR-016-web-verification-and-manual-code.es.md) §4): corto, alfanumérico y digitable (por defecto, 4 caracteres) o, con la digitación deshabilitada, 32 bytes en base64url.
3. **Almacenamiento en Redis:** la clave es `badge-code:<HMAC-SHA256(pepper, código normalizado)>`, con TTL igual al intervalo de rotación más 5 s ([ADR-016](ADR-016-web-verification-and-manual-code.es.md) §5). El valor contiene solo lo necesario para resolver (id del colaborador, emitido en, versión del esquema). El *pepper* vive en la configuración privada, nunca en Redis, así que un volcado de Redis no permite reconstruir códigos válidos aunque sean cortos.
4. **Consumo:** el código es de un solo uso (RF-07): `GETDEL` (o script Lua si hace falta comprobar más de un campo de forma atómica). La verificación del cliente es un comando, no una consulta.
5. El código nunca se registra en logs ni en auditoría; si hace falta correlación, se registra un hash truncado.
6. **Un solo código válido por colaborador (RF-04):** un puntero `badge-current:<collaboratorId>` guarda el hash del código vigente. La emisión, en un script Lua atómico, borra la clave del código anterior, crea la nueva con su TTL y actualiza el puntero; así rotar o refrescar invalida el código anterior aunque no haya expirado. Otra operación atómica, `revokeCurrent(collaboratorId)`, lee el puntero y borra la clave del código vigente y el propio puntero; la usan los *handlers* que revocan la sesión del dispositivo ([ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md) §6).
7. **Formato del QR** ([ADR-016](ADR-016-web-verification-and-manual-code.es.md)): el QR lleva el código dentro de la URL de la web de verificación, en el fragmento (`https://<dominio>/v#<código>`), para que no llegue a los logs del servidor.

## Consecuencias

- Los códigos no revelan nada del colaborador. Cuánto cuesta adivinarlos depende del formato que configure cada empresa; los límites de intentos de [ADR-016](ADR-016-web-verification-and-manual-code.es.md) §8 son obligatorios.
- Calcular un HMAC por emisión o verificación es despreciable frente a la latencia de red.
- Un QR con el código y el prefijo de URL es de baja densidad y fácil de escanear, también con una webcam.
- Un cliente que escanea o digita justo cuando el colaborador rota o refresca recibe un rechazo y debe usar el código nuevo.
