# ADR-001: App móvil unificada con React Native + Expo, solo Android y puertos de plataforma

> Versión en inglés: [ADR-001-mobile-app.en.md](ADR-001-mobile-app.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** HU-001 (RF-01, RF-02, RF-06, RF-10), RNF-UX-01, RNF-ARC-04, [ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md)

## Contexto

- Hay dos roles de uso, quien se identifica en una visita y quien verifica la identidad, con requisitos de seguridad y fricción distintos.
- Hoy no hay forma de probar la app en iOS, y el entregable mínimo solo necesita Android.
- La autenticación local y el almacenamiento seguro difieren entre plataformas y, en Android, entre fabricantes.
- Hay tres piezas que suelen confundirse:

  | Pieza | Qué es | Papel en gafete-system |
  | --- | --- | --- |
  | **React Native** | Framework para escribir apps nativas en TypeScript/React. | Base de la app móvil. |
  | **Expo** (SDK, Expo Router, EAS) | Módulos nativos mantenidos y herramientas sobre React Native. | Cámara, biometría, almacenamiento seguro, ubicación, navegación y compilación. |
  | **Expo Go** | App ya compilada que ejecuta el JavaScript del proyecto sin compilarlo. Solo trae los módulos del SDK de Expo. | Entorno de desarrollo y prueba del entregable mínimo. |

  La alternativa a Expo Go es un *development build*: una app propia, compilada con las librerías nativas que se quieran. Hace falta en cuanto se necesita código nativo fuera del SDK de Expo.

## Decisión

1. **Una sola app** que pide o recuerda el rol al inicio (**Cliente** o **Colaborador**) y permite cambiarlo. El modo Cliente no exige autenticación en esta fase.
2. **React Native con Expo** (la última versión del SDK que soporte Expo Go) y **Expo Router**.
3. **El entregable mínimo es solo Android.** iOS queda para cuando se pueda probar.
4. El entregable mínimo usa **solo módulos incluidos en Expo Go**:

   | Necesidad | Módulo |
   | --- | --- |
   | Escanear el QR (modo Cliente) | `expo-camera` |
   | Dibujar el QR (modo Colaborador) | `react-native-qrcode-svg` |
   | Biometría de nivel 3 | `expo-local-authentication` (`getEnrolledLevelAsync`, `biometricsSecurityLevel: 'strong'`) |
   | Credencial de sesión protegida | `expo-secure-store` (`requireAuthentication`) |
   | Ubicación opcional | `expo-location` |
   | Primer plano / segundo plano | `AppState` de React Native |

5. **Puertos de plataforma:** todo acceso a capacidades nativas pasa por interfaces propias:
   - `DeviceSecurityInspector`: nivel de biometría disponible y complejidad de la credencial del dispositivo.
   - `LocalAuthenticator`: solicita la autenticación local con el método permitido.
   - `SecureSessionStore`: guarda y lee la credencial de sesión, protegida por autenticación local.
   - `PasskeyAuthenticator`: reservado para una iteración posterior.

   Los adaptadores se separan con las extensiones por plataforma de Metro (`*.android.ts`, `*.ios.ts`). Para iOS se deja la interfaz y un adaptador que declara la plataforma como no soportada. La política de qué método aceptar ([ADR-002](ADR-002-collaborator-authentication-and-device-session.es.md)) es una función pura (`resolveLocalAuthMethod(platform, capabilities)`), fuera de los adaptadores y probada sin dispositivo.
6. La APK que se entrega se compila con EAS Build o con `expo prebuild` + Gradle, y contiene los mismos módulos que se probaron en Expo Go.
7. Cuando una iteración necesite código nativo propio (complejidad de la credencial del dispositivo, llaves de acceso), se pasa a *development builds* y se añaden adaptadores detrás de estos puertos, sin cambiar pantallas ni políticas.

## Consecuencias

- Hay una sola app que mantener y distribuir. El flujo del Cliente es inmediato y el modo Colaborador encapsula la biometría y los temporizadores.
- El desarrollo es rápido: basta con Expo Go en un teléfono Android con biometría de nivel 3.
- La versión del SDK queda atada a la que soporte Expo Go en cada momento.
- En Expo Go, el almacenamiento seguro y los permisos pertenecen a la app Expo Go, así que las pruebas finales de seguridad deben hacerse sobre la APK compilada.
- Añadir iOS consiste en escribir sus adaptadores y probarlos; pantallas, máquina de estados y política no cambian.
