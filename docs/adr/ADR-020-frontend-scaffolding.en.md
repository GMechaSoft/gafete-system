# ADR-020: Frontend scaffolding: layers, Expo versions, typed API client, tests and lint

> English translation of [ADR-020-frontend-scaffolding.es.md](ADR-020-frontend-scaffolding.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-06 · **Related:** RNF-SEG-03, RNF-MNT-01, [ADR-001](ADR-001-mobile-app.en.md), [ADR-009](ADR-009-backend-architecture.en.md), [ADR-011](ADR-011-angular-admin-web.en.md), [ADR-016](ADR-016-web-verification-and-manual-code.en.md), [ADR-017](ADR-017-workspace-tooling-baseline.en.md) (amends its §4)

## Context

- [ADR-001](ADR-001-mobile-app.en.md), [ADR-011](ADR-011-angular-admin-web.en.md) and [ADR-016](ADR-016-web-verification-and-manual-code.en.md) set the stack of `apps/mobile`, `apps/admin-web` and `apps/verify-web`. [ADR-017](ADR-017-workspace-tooling-baseline.en.md) sets their versions, tests and lint. Creating the three apps raised decisions those ADRs do not cover:
  - The Expo SDK decides the exact version of React, React Native and the native libraries shipped in Expo Go. pnpm installs Expo Router's optional dependencies at their latest version, which differs from the one in Expo Go.
  - `eslint-config-expo` 58 does not work with ESLint 10: `eslint-plugin-react` 7.37 calls `context.getFilename`, which ESLint 10 removed, and neither that plugin nor `eslint-plugin-import` 2.32 declares ESLint 10 support.
  - Frontends import only `@gafete/contracts` ([ADR-009](ADR-009-backend-architecture.en.md) §8), which holds only types ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §5); each app needs its own HTTP client.
  - `expo` declares its CLI, Metro and Babel as regular dependencies. As a result `pnpm check:licenses` counts the mobile app's build tooling as production dependencies.

## Decision

### 1. Layers of each app

| App | Folders |
| --- | --- |
| `apps/mobile` | `src/app` (Expo Router routes), `src/composition` (composition root: reads the configuration and creates the API client and, later, the platform adapters), `src/ui` → `src/hooks` → `src/api`, `src/config` and `src/platform` (the ports of [ADR-001](ADR-001-mobile-app.en.md) §5, with the first use case that needs them). |
| `apps/verify-web` | `src/main.tsx` (composition root), `src/ui` → `src/hooks` → `src/api` and `src/config`. |
| `apps/admin-web` | `src/app/core` (cross-cutting pieces: the API prefix and shared HTTP services; later, the session and XSRF of [ADR-015](ADR-015-admin-web-session.en.md)) and `src/app/features/<feature>` (`collaborator`, `admin-identity`), with components kept apart from their HTTP services. |

Components receive their dependencies as parameters or through injection (Angular), so they are tested with test doubles and no network.

### 2. Mobile app versions

- The versions the Expo SDK decides (`expo`, `expo-*`, `react`, `react-dom`, `react-native` and native libraries such as `react-native-svg`, `react-native-reanimated`, `react-native-worklets` or `react-native-gesture-handler`) are pinned in `apps/mobile/package.json` as `expo install` writes them, outside the `catalog:`.
- Expo Router's optional dependencies that pnpm would otherwise install on its own are declared too, so the JavaScript matches the native code shipped in Expo Go.
- `pnpm --filter @apps/mobile check:expo` (`expo install --check`) checks they match the SDK.
- Everything else (TypeScript, Vitest, `@types/react`, `openapi-fetch`) stays in the `catalog:`. The mobile app's React (pinned by Expo) and `verify-web`'s (from the catalog) are independent.

### 3. Typed client for each API

- **`apps/mobile` and `apps/verify-web`:** `openapi-fetch` (MIT, no dependencies of its own, from the same project as `openapi-typescript`), with `Client<PublicApiPaths>`. Paths, parameters, bodies and responses are checked at compile time against the contract.
- **`apps/admin-web`:** Angular's `HttpClient`, which provides the interceptors and XSRF that [ADR-015](ADR-015-admin-web-session.en.md) needs, typed with `AdminApiComponents['schemas']`.
- The public API client is repeated in the mobile app and in `verify-web`, because both may import only `@gafete/contracts`. If it grows, a shared package will be considered, which would require amending [ADR-009](ADR-009-backend-architecture.en.md) §8.

### 4. Build-time configuration

- `EXPO_PUBLIC_API_URL` (mobile) and `VITE_API_URL` (`verify-web`) are inlined into the bundle at build time: they never hold secrets.
- They are read one by one, by name, because Expo only replaces explicit references. They are validated at startup, and the error names the variable and the rule, never the value (RNF-SEG-03).
- `apps/admin-web` calls the relative path `/api`, which the development server (`proxy.conf.json`) and nginx in production forward to the admin API ([ADR-011](ADR-011-angular-admin-web.en.md) §3); it needs no configuration.
- Per-deployment runtime configuration (the API URL and `verify-web` branding, [ADR-016](ADR-016-web-verification-and-manual-code.en.md) §2) is decided with the deployment work. Until then, each deployment needs its own build.

### 5. Tests and lint

- **Tests:**
  - `apps/verify-web`: Vitest with jsdom and Testing Library, component tests included.
  - `apps/admin-web`: Angular's unit-test runner with Vitest and jsdom ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §3), with Vitest functions imported explicitly, as in the rest of the workspace.
  - `apps/mobile`: Vitest for pure logic only, without rendering components ([ADR-017](ADR-017-workspace-tooling-baseline.en.md) §3).
- **Lint, in the single root configuration:**
  - `angular-eslint` for `apps/admin-web`'s TypeScript and templates, with the accessibility rules;
  - `eslint-plugin-react-hooks` for the mobile app and `verify-web`, plus `eslint-plugin-react-refresh` for `verify-web`;
  - for the mobile app, the `eslint-plugin-expo` rules that Expo's configuration enables (`no-dynamic-env-var` and `no-env-var-destructuring`), instead of `eslint-config-expo`. The project returns to `eslint-config-expo` once its plugins work with ESLint 10.
- **Build:**
  - `apps/mobile`: `expo export --platform android` (Metro and Hermes bytecode). It checks that Metro resolves modules under pnpm's isolated install.
  - `apps/verify-web`: `vite build`.
  - `apps/admin-web`: `ng build`, which also checks templates (`strictTemplates`).
  - Turborepo includes the `EXPO_PUBLIC_*` and `VITE_*` variables and the `.env*` files in the `build` cache key.

### 6. Install scripts and licenses

- `allowBuilds` denies the scripts of `esbuild`, `lmdb`, `msgpackr-extract` and `@parcel/watcher`, brought in by `@angular/build`. Each installs prebuilt per-platform binaries as optional dependencies, and the Angular CLI denies the same four in the projects it creates. The mobile app and `verify-web` bring no install scripts.
- `scripts/check-licenses.mjs` tells two exception scopes apart:
  - `development`: valid for development dependencies only;
  - `build-tooling`: valid in production too, only for packages that compile an app and never reach what is delivered.
- There are two `build-tooling` exceptions today:
  - `lightningcss` (MPL-2.0), the CSS transformer in Vite and in `@expo/metro-config`;
  - `caniuse-lite` (CC-BY-4.0), data read by `browserslist`.

  Neither appears in the Metro bundle (checked with its source maps) nor in the web bundles.

### 7. Changes to other ADRs

- [ADR-017](ADR-017-workspace-tooling-baseline.en.md) §4: the mobile app uses the `eslint-plugin-expo` and `eslint-plugin-react-hooks` rules instead of Expo's configuration, until that configuration works with ESLint 10.

## Rejected alternatives

- **Expo versions in the `catalog:`:** `expo install` writes versions into `package.json` and does not understand catalogs, so checking them with `expo install --check` would no longer work.
- **Moving the workspace down to ESLint 9 to use `eslint-config-expo`:** it would hold back the whole workspace for one app.
- **A hand-written client on top of `fetch`:** it would type only the response, through a type assertion; paths and parameters would go unchecked.
- **`openapi-fetch` in Angular too:** it would give up `HttpClient`'s interceptors, which the session and XSRF of [ADR-015](ADR-015-admin-web-session.en.md) need.
- **Leaving the mobile app out of the production license check:** the dependencies that do ship in the app would go unreviewed.

## Consequences

- The three apps build and pass their tests and lint with the same root commands as the backend, and each shows whether its API answers.
- Upgrading the Expo SDK means changing its versions by hand in `apps/mobile/package.json` or running `expo install --fix`, and checking them with `check:expo`.
- The mobile app's lint lacks the React and import rules of Expo's configuration until they work with ESLint 10.
- There are two copies of the public API client (mobile and `verify-web`).
- Still pending, each arriving with its own work:
  - the nginx Docker images of both web apps, with `admin-web`'s proxy and `verify-web`'s `frame-ancestors`;
  - the mobile app's platform ports and Expo config plugins (camera, biometrics and location permissions);
  - the Android package identifier, set when the first APK is built.
