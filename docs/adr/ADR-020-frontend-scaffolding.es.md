# ADR-020: Andamiaje de los frontends: capas, versiones de Expo, cliente tipado de la API, pruebas y lint

> Versión en inglés: [ADR-020-frontend-scaffolding.en.md](ADR-020-frontend-scaffolding.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-06 · **Relacionado:** RNF-SEG-03, RNF-MNT-01, [ADR-001](ADR-001-mobile-app.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-011](ADR-011-angular-admin-web.es.md), [ADR-016](ADR-016-web-verification-and-manual-code.es.md), [ADR-017](ADR-017-workspace-tooling-baseline.es.md) (modifica su §4)

## Contexto

- [ADR-001](ADR-001-mobile-app.es.md), [ADR-011](ADR-011-angular-admin-web.es.md) y [ADR-016](ADR-016-web-verification-and-manual-code.es.md) fijan el stack de `apps/mobile`, `apps/admin-web` y `apps/verify-web`. [ADR-017](ADR-017-workspace-tooling-baseline.es.md) fija sus versiones, sus pruebas y su lint. Al crear las tres apps aparecieron decisiones que esos ADR no cubren:
  - El SDK de Expo decide la versión exacta de React, React Native y de las librerías nativas incluidas en Expo Go. pnpm instala las dependencias opcionales de Expo Router en su última versión, distinta de la que trae Expo Go.
  - `eslint-config-expo` 58 no funciona con ESLint 10: `eslint-plugin-react` 7.37 llama a `context.getFilename`, que ESLint 10 eliminó, y ni ese plugin ni `eslint-plugin-import` 2.32 declaran compatibilidad con ESLint 10.
  - Los frontends solo importan `@gafete/contracts` ([ADR-009](ADR-009-backend-architecture.es.md) §8), que contiene solo tipos ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §5); cada app necesita su propio cliente HTTP.
  - `expo` declara su CLI, Metro y Babel como dependencias normales. Por eso `pnpm check:licenses` cuenta las herramientas de compilación de la app móvil como dependencias de producción.

## Decisión

### 1. Capas de cada app

| App | Carpetas |
| --- | --- |
| `apps/mobile` | `src/app` (rutas de Expo Router), `src/composition` (raíz de composición: lee la configuración y crea el cliente de la API y, más adelante, los adaptadores de plataforma), `src/ui` → `src/hooks` → `src/api`, `src/config` y `src/platform` (puertos de [ADR-001](ADR-001-mobile-app.es.md) §5, con el primer caso de uso que los necesite). |
| `apps/verify-web` | `src/main.tsx` (raíz de composición), `src/ui` → `src/hooks` → `src/api` y `src/config`. |
| `apps/admin-web` | `src/app/core` (piezas transversales: prefijo de la API y servicios HTTP compartidos; más adelante, sesión y XSRF de [ADR-015](ADR-015-admin-web-session.es.md)) y `src/app/features/<funcionalidad>` (`collaborator`, `admin-identity`), con los componentes separados de sus servicios HTTP. |

Los componentes reciben sus dependencias por parámetros o por inyección (Angular), de modo que se prueban con dobles sin red.

### 2. Versiones de la app móvil

- Las versiones que decide el SDK de Expo (`expo`, `expo-*`, `react`, `react-dom`, `react-native` y las librerías nativas como `react-native-svg`, `react-native-reanimated`, `react-native-worklets` o `react-native-gesture-handler`) se fijan en `apps/mobile/package.json` tal como las escribe `expo install`, fuera del `catalog:`.
- Se declaran también las dependencias opcionales de Expo Router que pnpm instalaría por su cuenta, para que el JavaScript coincida con el código nativo incluido en Expo Go.
- `pnpm --filter @apps/mobile check:expo` (`expo install --check`) comprueba que coinciden con el SDK.
- El resto (TypeScript, Vitest, `@types/react`, `openapi-fetch`) sigue en el `catalog:`. La React de la app móvil (la que fija Expo) y la de `verify-web` (la del catálogo) son independientes.

### 3. Cliente tipado de cada API

- **`apps/mobile` y `apps/verify-web`:** `openapi-fetch` (MIT, sin dependencias propias, del mismo proyecto que `openapi-typescript`), con `Client<PublicApiPaths>`. Rutas, parámetros, cuerpos y respuestas se comprueban en compilación contra el contrato.
- **`apps/admin-web`:** `HttpClient` de Angular, que aporta los interceptores y el XSRF que necesita [ADR-015](ADR-015-admin-web-session.es.md), tipado con `AdminApiComponents['schemas']`.
- El cliente de la API pública se repite en la app móvil y en `verify-web`, porque ambas solo pueden importar `@gafete/contracts`. Si crece, se evaluará un paquete compartido, lo que exigiría modificar [ADR-009](ADR-009-backend-architecture.es.md) §8.

### 4. Configuración en compilación

- `EXPO_PUBLIC_API_URL` (móvil) y `VITE_API_URL` (`verify-web`) se incrustan en el bundle al compilar: nunca llevan secretos.
- Se leen una a una por su nombre, porque Expo solo sustituye las referencias explícitas. Se validan al arrancar, y el error nombra la variable y la regla, nunca el valor (RNF-SEG-03).
- `apps/admin-web` llama a la ruta relativa `/api`, que el servidor de desarrollo (`proxy.conf.json`) y nginx en producción reenvían a la API administrativa ([ADR-011](ADR-011-angular-admin-web.es.md) §3); no necesita configuración.
- La configuración de cada despliegue en tiempo de ejecución (URL de la API y marca de `verify-web`, [ADR-016](ADR-016-web-verification-and-manual-code.es.md) §2) se decide con el trabajo de despliegue. Hasta entonces, cada despliegue necesita su propia compilación.

### 5. Pruebas y lint

- **Pruebas:**
  - `apps/verify-web`: Vitest con jsdom y Testing Library, incluidas pruebas de componentes.
  - `apps/admin-web`: el ejecutor de pruebas de Angular con Vitest y jsdom ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §3), con las funciones de Vitest importadas explícitamente, igual que en el resto del workspace.
  - `apps/mobile`: Vitest solo para lógica pura, sin renderizar componentes ([ADR-017](ADR-017-workspace-tooling-baseline.es.md) §3).
- **Lint, en la configuración única de la raíz:**
  - `angular-eslint` para el TypeScript y las plantillas de `apps/admin-web`, con las reglas de accesibilidad;
  - `eslint-plugin-react-hooks` para la app móvil y `verify-web`, más `eslint-plugin-react-refresh` para `verify-web`;
  - para la app móvil, las reglas de `eslint-plugin-expo` que activa la configuración de Expo (`no-dynamic-env-var` y `no-env-var-destructuring`), en lugar de `eslint-config-expo`. Se volverá a `eslint-config-expo` cuando sus plugins funcionen con ESLint 10.
- **Compilación:**
  - `apps/mobile`: `expo export --platform android` (Metro y bytecode de Hermes). Comprueba que Metro resuelve los módulos con la instalación aislada de pnpm.
  - `apps/verify-web`: `vite build`.
  - `apps/admin-web`: `ng build`, que además comprueba las plantillas (`strictTemplates`).
  - Turborepo incluye en la caché de `build` las variables `EXPO_PUBLIC_*` y `VITE_*` y los archivos `.env*`.

### 6. Scripts de instalación y licencias

- `allowBuilds` deniega los scripts de `esbuild`, `lmdb`, `msgpackr-extract` y `@parcel/watcher`, que trae `@angular/build`. Cada uno instala binarios precompilados por plataforma como dependencias opcionales, y el CLI de Angular deniega los mismos en los proyectos que crea. La app móvil y `verify-web` no traen scripts de instalación.
- `scripts/check-licenses.mjs` distingue dos ámbitos de excepción:
  - `development`: válida solo en dependencias de desarrollo;
  - `build-tooling`: válida también en producción, solo para paquetes que compilan una app y nunca llegan a lo que se entrega.
- Hoy hay dos excepciones `build-tooling`:
  - `lightningcss` (MPL-2.0), que transforma CSS en Vite y en `@expo/metro-config`;
  - `caniuse-lite` (CC-BY-4.0), datos que lee `browserslist`.

  Ninguna aparece en el bundle de Metro (comprobado con sus *source maps*) ni en los bundles web.

### 7. Cambios en otros ADR

- [ADR-017](ADR-017-workspace-tooling-baseline.es.md) §4: la app móvil usa las reglas de `eslint-plugin-expo` y `eslint-plugin-react-hooks` en lugar de la configuración de Expo, mientras esta no funcione con ESLint 10.

## Alternativas descartadas

- **Versiones de Expo en el `catalog:`:** `expo install` escribe versiones en `package.json` y no entiende los catálogos, así que comprobarlas con `expo install --check` dejaría de servir.
- **Bajar el workspace a ESLint 9 para usar `eslint-config-expo`:** retrasaría todo el workspace por una sola app.
- **Cliente escrito a mano sobre `fetch`:** solo tiparía la respuesta, con una conversión de tipo; las rutas y los parámetros quedarían sin comprobar.
- **`openapi-fetch` también en Angular:** se perderían los interceptores de `HttpClient`, que la sesión y el XSRF de [ADR-015](ADR-015-admin-web-session.es.md) necesitan.
- **Excluir la app móvil de la comprobación de licencias de producción:** dejaría sin revisar las dependencias que sí van en la app.

## Consecuencias

- Las tres apps compilan, pasan sus pruebas y su lint con los mismos comandos de la raíz que el backend, y cada una muestra si su API responde.
- Actualizar el SDK de Expo significa cambiar a mano sus versiones en `apps/mobile/package.json` o usar `expo install --fix`, y comprobarlas con `check:expo`.
- El lint de la app móvil no incluye las reglas de React ni de importaciones de la configuración de Expo hasta que funcionen con ESLint 10.
- Hay dos copias del cliente de la API pública (móvil y `verify-web`).
- Siguen pendientes y llegan con su trabajo:
  - las imágenes Docker con nginx de las dos webs, con el *proxy* de `admin-web` y el `frame-ancestors` de `verify-web`;
  - los puertos de plataforma de la app móvil y los *config plugins* de Expo (permisos de cámara, biometría, ubicación);
  - el identificador del paquete Android, que se fija al compilar la primera APK.
