# Arquitectura objetivo

> Versión en inglés: [overview.en.md](overview.en.md)

El sistema se estructurará bajo **Arquitectura Hexagonal (Ports & Adapters)**, **DDD táctico** y **CQRS** en el backend, junto con una **aplicación móvil unificada** (Cliente / Colaborador).

Requerimientos que esta arquitectura atiende: RNF-ARC-01, RNF-ARC-02, RNF-ARC-03, RNF-SEG-03, RNF-MNT-01 ([HU-001](../stories/HU-001/non-functional-requirements.es.md)). Patrones concretos heredados de proyectos previos: [reference-projects.es.md](reference-projects.es.md).

## 1. Backend: separación estricta de dominio y persistencia

Cada capa es un paquete propio de un monorepo pnpm + Turborepo, y cada ejecutable (`apps/public-api`, `apps/admin-api`, `apps/worker-audit`) es su propio *composition root* ([ADR-009](../adr/ADR-009-backend-architecture.es.md)). El detalle de paquetes y dependencias permitidas está en ese ADR.

### Capa de Dominio (`@core/domain`)

* Contiene entidades/agregados puros, *value objects*, invariantes de negocio, eventos de dominio y puertos (interfaces con tokens de inyección explícitos, por ejemplo `Symbol`).
* **Sin dependencias de framework ni de ORM/base de datos:** ni TypeORM, ni NestJS, ni detalles de SQL o esquemas de tabla contaminan el dominio. El núcleo reutilizable (`ValidationSet`, errores de dominio) vive en su carpeta `sdk/`; el paquete no depende de ningún otro.

### Capa de Aplicación (`@core/application`)

* Implementa casos de uso divididos en **Comandos** y **Consultas** utilizando un **paquete CQRS ya construido** (`@nestjs/cqrs` con `CommandBus` / `QueryBus` / `EventBus`) en lugar de cablear handlers manualmente o construir un bus propio.
* El handler es el caso de uso y define el límite transaccional con el puerto `UnitOfWork`; el dominio decide, pero no abre ni confirma transacciones.
* Coordina puertos, dispara eventos de dominio o eventos de auditoría hacia el broker y mapea entre DTOs/objetos de aplicación y modelos de dominio.

### Adaptadores (`@adapters/*`)

* Implementa los puertos de dominio (adaptadores) para **PostgreSQL** (datos maestros y auditoría liviana), **Valkey**, compatible con Redis (tokens QR efímeros con TTL y consumo atómico), **RabbitMQ** (publicación/consumo asíncrono de auditoría) y el **archivo inmutable de auditoría** en almacenamiento compatible con S3 con Object Lock ([ADR-004](../adr/ADR-004-two-tier-async-audit.es.md)).
* **Entidades de base de datos aisladas:** las entidades ORM viven exclusivamente en `persistence-typeorm-base` (con especializaciones por motor en `persistence-typeorm-postgres`). Su construcción, rehidratación (`toDomain` / `toPersistence`) o índices nunca condicionan la lógica de negocio ni las invariantes del dominio, y las reglas de dominio nunca alteran la estructura o rehidratación de las entidades de BD.

### Capa de Presentación / API (`apps/*/src/http`)

* Dos superficies separadas ([ADR-009](../adr/ADR-009-backend-architecture.es.md)): `apps/public-api` (colaboradores y clientes, expuesta a internet) y `apps/admin-api` (Recursos Humanos y Administrador, solo red interna). Cada app contiene sus propios controladores en `src/http/`; ambas despachan los mismos comandos y consultas y solo importan `@core/application` y `@adapters/http-common`.
* Controladores delgados que delegan en `CommandBus` / `QueryBus`, DTOs de entrada/salida con validación en el borde, *guards* de autenticación/biometría y filtros globales de excepciones (mapeando errores de dominio a respuestas HTTP consistentes como `400` / `422` en lugar de `500`).

## 2. Flujo de datos y mapeo entre capas

Para evitar fugas de acoplamiento entre capas:

1. `DTO de API` ↔ `Comando / Consulta / DTO de Aplicación`
2. `Capa de Aplicación` ↔ `Modelo de Dominio` (fábricas/métodos de dominio como `create()` / `reconstitute()` con invariantes)
3. `Adaptador de Persistencia (Infraestructura)` ↔ `Entidad de Base de Datos / Esquema de caché`

Cada frontera realiza mapeo explícito; ninguna capa superior expone entidades ORM ni ninguna capa inferior impone reglas de negocio dentro de las entidades de BD.

## 3. Cliente móvil unificado (Cliente / Colaborador)

* Organizado por capas desacopladas (`ui`/pantallas/componentes → `hooks`/máquina de estados → `api`/cliente HTTP → `types`/contratos).
* **Modo Colaborador:** maneja estado de bloqueo (`LOCKED`), biometría fuerte al entrar/volver a primer plano, rotación periódica del código de verificación, el mismo en el QR y en el valor digitable (cada 120 s, TTL 125 s, configurables) y corte tras la ventana máxima continua (5 min).
* **Modo Cliente:** prioriza baja fricción (cámara directa, envío opcional de ubicación, visualización de ficha verificada desde servidor).
* **Contratos compartidos:** idealmente mantener tipos/esquemas compartidos o sincronizados entre backend y app móvil para reducir desincronización.
* **Puertos de plataforma** ([ADR-001](../adr/ADR-001-mobile-app.es.md)): `DeviceSecurityInspector`, `LocalAuthenticator`, `SecureSessionStore` y, reservado para una iteración posterior, `PasskeyAuthenticator` ([ADR-002](../adr/ADR-002-collaborator-authentication-and-device-session.es.md)), con adaptadores `*.android.ts` (entregable mínimo) y `*.ios.ts` (posterior). La política de qué método aceptar es una función pura fuera de los adaptadores.

## 4. Interfaz web administrativa (Recursos Humanos / Administrador)

* Aplicación Angular independiente ([ADR-011](../adr/ADR-011-angular-admin-web.es.md)) que consume la **API administrativa**, solo accesible desde la red interna ([ADR-009](../adr/ADR-009-backend-architecture.es.md)).
* Organizada por funcionalidades (`features/`) con servicios HTTP separados de los componentes, como en finance-app.
* La autorización por rol se aplica en el backend; la interfaz solo oculta lo que el rol no puede usar.
* Inicio de sesión con usuario, contraseña y llave de acceso (WebAuthn) como segundo factor ([ADR-013](../adr/ADR-013-passkey-second-factor-for-admin-web.es.md)).

## 5. Web de verificación (clientes sin la app)

* SPA pública y ligera en React + Vite ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.es.md)) que consume la verificación de la **API pública**. No tiene inicio de sesión ni cookies.
* Una sola pantalla con dos opciones: escanear el QR (cámara del teléfono o webcam) o digitar el código corto.
* Se abre directamente desde el QR (la URL lleva el token en el fragmento) o incrustada por iframe en la web pública de cada empresa, limitada a los orígenes permitidos en la configuración del despliegue (`frame-ancestors`).
* Logo, colores y textos configurables por despliegue.

## 6. Stack tecnológico propuesto

| Capa / Componente | Tecnología propuesta | Rol en el sistema |
| --- | --- | --- |
| **Backend API** | **Node.js + TypeScript + NestJS** | Arquitectura modular hexagonal + CQRS con paquete oficial (`@nestjs/cqrs`). |
| **CQRS** | **Paquete existente (`@nestjs/cqrs`)** | `CommandBus`, `QueryBus` y `EventBus` sin implementación manual del bus. |
| **BD relacional (fuente de verdad + auditoría liviana)** | **PostgreSQL** | Datos maestros de identidad/estado y resumen liviano de eventos auditables. |
| **Almacén efímero (QR con TTL)** | **Valkey** (protocolo Redis, [ADR-017](../adr/ADR-017-workspace-tooling-baseline.es.md)) | Códigos de verificación temporales, guardados con HMAC y con `TTL` (ej. 125 s), y consumo atómico (`GETDEL` / Lua). |
| **Mensajería asíncrona** | **RabbitMQ** | Desacoplar el envío y procesamiento de auditoría en dos pistas sin bloquear el core. |
| **Auditoría detallada e inmutable** | **Almacenamiento de objetos compatible con S3, con Object Lock** (`@aws-sdk/client-s3`) | Eventos enriquecidos, ubicación opcional y registro que no se puede alterar ni borrar durante la retención ([ADR-004](../adr/ADR-004-two-tier-async-audit.es.md)). |
| **App móvil unificada** | **React Native + Expo + Expo Router**; entregable mínimo solo Android y limitado a los módulos de **Expo Go** ([ADR-001](../adr/ADR-001-mobile-app.es.md)) | Una sola app con selector de rol (Cliente/Colaborador) y módulos nativos de cámara + biometría fuerte. Módulo nativo propio para la complejidad de la credencial en Android: iteración posterior ([ADR-002](../adr/ADR-002-collaborator-authentication-and-device-session.es.md)). |
| **Interfaz web administrativa** | **Angular 21 o superior** (última estable), Vitest, nginx | Alta, edición y cambio de estado de colaboradores para Recursos Humanos y Administrador. Llaves de acceso con WebAuthn (`@simplewebauthn`). |
| **Web de verificación** | **React + Vite**, nginx | Verificación pública desde el navegador (escaneo o código digitable), integrable por iframe en la web de cada empresa ([ADR-016](../adr/ADR-016-web-verification-and-manual-code.es.md)). |
| **Monorepo** | **pnpm workspaces + Turborepo** | Un paquete por capa y un *composition root* por ejecutable; backend, móvil y web en un mismo workspace ([ADR-009](../adr/ADR-009-backend-architecture.es.md)). |
| **Calidad, pruebas y contenedores** | **Vitest, ESLint, dependency-cruiser, Docker / Docker Compose** | Pruebas unitarias con puertos simulados, validación estática, entorno local con Compose y despliegue contenedorizado ([ADR-017](../adr/ADR-017-workspace-tooling-baseline.es.md)). |
