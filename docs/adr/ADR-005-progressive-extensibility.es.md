# ADR-005: Extensibilidad progresiva para autenticación de clientes, ubicación y visitas autorizadas

> Versión en inglés: [ADR-005-progressive-extensibility.en.md](ADR-005-progressive-extensibility.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** HU-001 (RF-08), RNF-ARC-03

## Contexto

En esta primera etapa se prioriza la baja fricción del cliente, pero se prevén reglas más estrictas a futuro (identidad del cliente, ubicación y validación de visitas autorizadas).

## Decisión

Diseñar los flujos y contratos de verificación permitiendo campos/contextos opcionales y políticas de validación extensibles para incorporar autenticación de clientes, control de ubicación y autorización previa de visitas en fases posteriores sin romper el núcleo actual.

## Consecuencias

La puesta en marcha inicial es ágil y de baja fricción, manteniendo una ruta limpia para endurecer controles conforme evolucione el producto.
