# ADR-018: Hash de contraseñas con Argon2id de `node:crypto`, sobre la última versión estable de Node

> Versión en inglés: [ADR-018-password-hashing-argon2id-node-crypto.en.md](ADR-018-password-hashing-argon2id-node-crypto.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-06 · **Relacionado:** RF-11, RF-12, [ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-012](ADR-012-initial-access-provisioning-port.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-017](ADR-017-workspace-tooling-baseline.es.md) (modifica su §1), [ADR-021](ADR-021-collaborator-onboarding.es.md)

## Contexto

- Los colaboradores ([ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md)) y las cuentas administrativas ([ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md)) inician sesión con contraseña. Tanto las contraseñas iniciales generadas ([ADR-012](ADR-012-initial-access-provisioning-port.es.md)) como las que elige cada usuario se guardan solo como hash.
- `@adapters/security` implementa ese hash ([ADR-009](ADR-009-backend-architecture.es.md) §4), pero ningún ADR fijaba el algoritmo ni la biblioteca.
- Node incluye Argon2 en `node:crypto` (`crypto.argon2`, desde la 24.7) sin dependencias nativas. La documentación de Node 26 no la marca como experimental: hereda la estabilidad del módulo (*Stable*).
- Las bibliotecas de terceros para Argon2 traen binarios nativos con scripts de instalación. bcrypt trunca la contraseña a 72 bytes y resiste peor el hardware especializado.
- Se decide trabajar con la última versión estable de Node. A la fecha es la 26, LTS activa; de la 27 solo hay versiones alfa.

## Decisión

### 1. Algoritmo y parámetros

- **Argon2id** con `crypto.argon2` de `node:crypto`, en su forma asíncrona: se ejecuta en el *threadpool* de libuv y no bloquea el bucle de eventos. `argon2Sync` no se usa al atender una petición.
- Parámetros por defecto, los mínimos que recomienda OWASP para Argon2id: 19 MiB de memoria (`memory: 19456`, en bloques de 1 KiB), 2 pasadas, paralelismo 1, sal aleatoria de 16 bytes (`nonce`) y hash de 32 bytes. Cada despliegue puede subirlos.
- El hash se guarda en formato PHC (`$argon2id$v=19$m=19456,t=2,p=1$<sal>$<hash>`), con los parámetros junto al resultado. Así se verifica un hash antiguo después de subir los parámetros, y la contraseña se vuelve a hashear con los nuevos en el siguiente inicio de sesión correcto.
- La comparación es de tiempo constante (`crypto.timingSafeEqual`).
- La contraseña se normaliza a Unicode NFKC antes de calcular el hash, para que la misma contraseña escrita con teclados distintos coincida.
- Al verificar, un hash con formato inválido o con parámetros fuera de unos límites (memoria, pasadas, longitudes) no coincide nunca, para que una fila alterada no dispare un cálculo desmedido.
- Sin *pepper* en el MVP.
- El puerto `PasswordHasher` vive en `@core/application` y su adaptador, `Argon2idPasswordHasher`, en `@adapters/security`. Llegaron con el alta de colaborador ([ADR-021](ADR-021-collaborator-onboarding.es.md)).

### 2. Versión de Node

- Node se fija por proyecto en `devEngines.runtime` del `package.json` raíz (`26.14.0`, `onFail: download`). pnpm descarga esa versión y la usa en todos los scripts, sin depender del Node instalado en la máquina. `.nvmrc` y las imágenes `node:26-alpine` siguen la misma versión mayor.
- `engines.node: >=26.0.0`: se deja de admitir Node 24. `@types/node` sigue a la versión fijada.
- Las actualizaciones dentro de la 26 se hacen con `pnpm runtime set node 26`. Se pasa a una versión mayor nueva cuando llegue a LTS.
- Esto sustituye la fila de Node.js de [ADR-017](ADR-017-workspace-tooling-baseline.es.md) §1.

## Alternativas descartadas

- **`argon2` o `@node-rs/argon2`:** binarios nativos o precompilados con scripts de instalación, que la política de pnpm bloquea. Además, amplían la cadena de suministro para algo que Node ya trae.
- **bcrypt:** trunca a 72 bytes y resiste peor el ataque con GPU.
- **scrypt de `node:crypto`:** es válido, pero OWASP prefiere Argon2id.
- ***Pepper* (parámetro `secret`):** protegería los hashes si se filtrara la base de datos sin el secreto, pero obliga a custodiar y rotar otra clave. Se reevaluará más adelante.
- **Mantener Node 24 como mínimo:** obligaría a probar dos versiones y retrasaría el uso de la última estable.

## Consecuencias

- El hash de contraseñas no añade ninguna dependencia.
- Cada verificación ocupa unos 19 MiB durante el cálculo. Las que se ejecutan a la vez quedan limitadas por el tamaño del *threadpool* de libuv (`UV_THREADPOOL_SIZE`, 4 por defecto), que se dimensiona en el despliegue.
- `npm` y `npx` con un Node global distinto de la 26 fallan en el repositorio (`EBADDEVENGINES`); se usa `pnpm exec`.
