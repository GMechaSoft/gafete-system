# ADR-001: Unified mobile app with React Native + Expo, Android-only and platform ports

> English translation of [ADR-001-mobile-app.es.md](ADR-001-mobile-app.es.md). The Spanish version is the source of truth.

**Status:** Accepted · **Date:** 2026-12-04 · **Related:** HU-001 (RF-01, RF-02, RF-06, RF-10), RNF-UX-01, RNF-ARC-04, [ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md)

## Context

- There are two usage roles, the person identifying themselves on a visit and the person verifying the identity, with different security and friction requirements.
- There is currently no way to test the app on iOS, and the MVP only needs Android.
- Local authentication and secure storage differ between platforms and, on Android, between manufacturers.
- Three pieces are often confused:

  | Piece | What it is | Role in gafete-system |
  | --- | --- | --- |
  | **React Native** | Framework for writing native apps in TypeScript/React. | Base of the mobile app. |
  | **Expo** (SDK, Expo Router, EAS) | Maintained native modules and tooling on top of React Native. | Camera, biometrics, secure storage, location, navigation and builds. |
  | **Expo Go** | A prebuilt app that runs the project's JavaScript without compiling it. It ships only the Expo SDK modules. | Development and test environment for the MVP. |

  The alternative to Expo Go is a *development build*: an app of your own, compiled with whatever native libraries you need. It is required as soon as native code outside the Expo SDK is needed.

## Decision

1. **A single app** that asks for or remembers the role at startup (**Client** or **Collaborator**) and lets the user switch it. Client mode requires no authentication in this phase.
2. **React Native with Expo** (the latest SDK version supported by Expo Go) and **Expo Router**.
3. **The MVP is Android-only.** iOS waits until it can be tested.
4. The MVP uses **only modules shipped in Expo Go**:

   | Need | Module |
   | --- | --- |
   | Scan the QR (Client mode) | `expo-camera` |
   | Draw the QR (Collaborator mode) | `react-native-qrcode-svg` |
   | Class 3 biometrics | `expo-local-authentication` (`getEnrolledLevelAsync`, `biometricsSecurityLevel: 'strong'`) |
   | Protected session credential | `expo-secure-store` (`requireAuthentication`) |
   | Optional location | `expo-location` |
   | Foreground / background | React Native `AppState` |

5. **Platform ports:** every access to native capabilities goes through our own interfaces:
   - `DeviceSecurityInspector`: available biometric level and device-credential complexity.
   - `LocalAuthenticator`: requests local authentication with the allowed method.
   - `SecureSessionStore`: stores and reads the session credential, protected by local authentication.
   - `PasskeyAuthenticator`: reserved for a later iteration.

   Adapters are split with Metro's platform extensions (`*.android.ts`, `*.ios.ts`). For iOS there is the interface and an adapter that reports the platform as unsupported. The policy deciding which method to accept ([ADR-002](ADR-002-collaborator-authentication-and-device-session.en.md)) is a pure function (`resolveLocalAuthMethod(platform, capabilities)`), outside the adapters and tested without a device.
6. The delivered APK is built with EAS Build or with `expo prebuild` + Gradle, and contains the same modules that were tested in Expo Go.
7. When an iteration needs custom native code (device-credential complexity, passkeys), development moves to *development builds* and adapters are added behind these ports, without changing screens or policies.

## Consequences

- There is a single app to maintain and distribute. The Client flow is immediate and Collaborator mode encapsulates biometrics and timers.
- Development is fast: Expo Go on an Android phone with Class 3 biometrics is enough.
- The SDK version is tied to whatever Expo Go supports at any given time.
- In Expo Go, secure storage and permissions belong to the Expo Go app, so final security tests must run on the compiled APK.
- Adding iOS means writing and testing its adapters; screens, state machine and policy do not change.
