# ADR-011: Interfaz web administrativa en Angular

> Versión en inglés: [ADR-011-angular-admin-web.en.md](ADR-011-angular-admin-web.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** RF-11, RF-12, [ADR-001](ADR-001-mobile-app.es.md), [ADR-009](ADR-009-backend-architecture.es.md), [ADR-013](ADR-013-passkey-second-factor-for-admin-web.es.md), [ADR-015](ADR-015-admin-web-session.es.md), [reference-projects](../architecture/reference-projects.es.md) #13

## Contexto

- Recursos Humanos y Administrador gestionan colaboradores (RF-11); es trabajo de escritorio, distinto del uso en campo de la app móvil.
- La app móvil unificada (ADR-001) está pensada para Cliente y Colaborador; meter ahí la gestión administrativa mezclaría permisos y pantallas de naturaleza distinta.
- finance-app ya tiene una interfaz Angular (Angular 22, Vitest, imagen Docker con nginx que hace de *proxy* de `/api/` hacia la API) que sirve de base.

## Decisión

1. Una aplicación web independiente, **Angular 21 o superior** (la última estable al crear el proyecto), para Recursos Humanos y Administrador.
2. Consume la API administrativa, solo accesible desde la red interna ([ADR-009](ADR-009-backend-architecture.es.md)). La autorización por rol se aplica **en el backend**; la interfaz solo oculta lo que el rol no puede usar.
3. Se despliega como contenedor nginx que sirve la compilación y hace de *proxy* de `/api/`, siguiendo el patrón de finance-app.
4. Los contratos (DTOs de API) se mantienen sincronizados entre backend, app móvil y web.

## Consecuencias

- Los contratos se comparten con el paquete `@gafete/contracts`, generado desde OpenAPI ([ADR-009](ADR-009-backend-architecture.es.md)).
- La app móvil no carga código ni permisos administrativos.
- Un stack de frontend más que mantener (Angular además de React Native), aceptable porque el proyecto es un laboratorio y la base ya existe en finance-app.
