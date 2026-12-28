# HU-001: Gafete digital verificable (Cliente / Colaborador)

> Versión en inglés: [README.en.md](README.en.md)

**Estado:** En definición · **Tipo:** Laboratorio (proyecto personal)

## Descripción

- **Como** colaborador, **quiero** presentar un gafete digital con un código QR efímero protegido por biometría fuerte, **para** que un cliente pueda confirmar mi identidad durante una visita.
- **Como** cliente, **quiero** escanear ese QR sin registrarme y ver la ficha oficial del colaborador emitida por el servidor, **para** saber que quien me visita es quien dice ser.

## Alcance

| Dentro del alcance | Fuera del alcance (fases posteriores) |
| --- | --- |
| App móvil única con selección de modo Cliente / Colaborador | Autenticación de clientes |
| Biometría fuerte del colaborador en cada entrada a primer plano | Asociar la verificación a un cliente específico |
| Código opaco efímero, el mismo en el QR y para digitar (rotación 120 s, TTL 125 s, ventana máx. 5 min; formato configurable por empresa) | Ubicación obligatoria |
| Verificación en backend: vigencia, consumo y estado laboral activo | Validación previa de visita autorizada |
| Ubicación opcional del cliente (no bloqueante) | |
| Auditoría asíncrona en dos niveles vía RabbitMQ | |
| Acceso del colaborador con usuario y contraseña (cambio obligatorio de la inicial); después, biometría de nivel 3; sesión sin caducidad | Envío de la contraseña inicial al correo corporativo |
| Interfaz web (Angular) para Recursos Humanos y Administrador: alta, edición y cambio de estado de colaboradores | Consulta de la bitácora de auditoría por el Administrador |
| QR de un solo uso, con botón de refresco manual limitado; emitir uno nuevo invalida el anterior | |
| App móvil en **Android** con biometría de nivel 3, con puertos de plataforma | App en iOS (preparada por diseño, sin implementar ni probar); credencial del dispositivo como alternativa en Android (módulo nativo) |
| Contraseña inicial aleatoria por colaborador (caduca el mismo día; Recursos Humanos puede regenerarla), detrás de un puerto de provisión; correo corporativo obligatorio | Invitación por correo corporativo |
| Interfaz web con segundo factor por llave de acceso (varias por usuario); asistente del primer Administrador y recuperación con código de servidor (clave en la configuración privada) | Endurecimiento del código de servidor (pendiente antes de producción) |
| Roles: Colaborador, Recursos Humanos – Consulta, Recursos Humanos – Gestión, Administrador (varios; Recursos Humanos los crea pendientes, solo un Administrador o la recuperación los habilita) | |
| Un solo dispositivo por colaborador, con sesión revocable; app móvil con React Native + Expo, limitada a Expo Go | Llaves de acceso en la app móvil |
| Verificación desde cualquier navegador, sin la app: escaneando el QR (teléfono o webcam) o digitando un código corto; web ligera integrable por iframe en la web de cada empresa | Mantener las webs públicas de las empresas |

## Documentos de la historia

| Documento | Contenido |
| --- | --- |
| [functional-requirements.es.md](functional-requirements.es.md) | Requerimientos funcionales `RF-01` … `RF-13`, fuera de alcance, decisiones registradas y preguntas abiertas |
| [non-functional-requirements.es.md](non-functional-requirements.es.md) | Requerimientos no funcionales por categoría (`RNF-<CAT>-NN`) |
| [acceptance-criteria.es.md](acceptance-criteria.es.md) | Criterios de aceptación `CA-01` … `CA-63` (*Dado / Cuando / Entonces*) |

Documentos relacionados fuera de la historia:

- Arquitectura objetivo y stack: [`../../architecture/overview.es.md`](../../architecture/overview.es.md)
- Lecciones de proyectos previos: [`../../architecture/reference-projects.es.md`](../../architecture/reference-projects.es.md)
- Decisiones: [índice de ADRs](../../../README.md#índice-de-adrs). Todos aceptados: [`ADR-001`](../../adr/ADR-001-mobile-app.es.md) a [`ADR-023`](../../adr/ADR-023-chosen-passwords-sign-in-limits-and-setup-flow.es.md).

## Historial

Los archivos originales `HU-001.1` (requerimientos + ADRs) y `HU-001.2` (arquitectura + stack) se conservan sin cambios en [`archive/`](archive/). Su contenido quedó distribuido así:

| Origen | Destino |
| --- | --- |
| HU-001.1 §1 (RF-01 … RF-09) | `functional-requirements` |
| HU-001.1 §2 (RNF-01 … RNF-05) + HU-001.2 §3 (RNF-ARC/SEG/RND/ESC/MNT/UX) | `non-functional-requirements` (consolidados; ver tabla de trazabilidad) |
| HU-001.1 §3 (ADR-001 … ADR-005) | `docs/adr/` |
| HU-001.2 §1–2 (capas, mapeo, móvil, stack) | `docs/architecture/overview` |
