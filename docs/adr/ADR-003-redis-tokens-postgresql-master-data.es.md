# ADR-003: Arquitectura híbrida con Redis para tokens efímeros y PostgreSQL para datos maestros

> Versión en inglés: [ADR-003-redis-tokens-postgresql-master-data.en.md](ADR-003-redis-tokens-postgresql-master-data.en.md)

**Estado:** Aceptado · **Fecha:** 2026-12-04 · **Relacionado:** HU-001 (RF-04, RF-07), RNF-RND-01, RNF-ESC-01

## Contexto

Los códigos QR tienen una vida muy corta (segundos) y requieren validación/consumo rápido y atómico, mientras que los perfiles de colaboradores y reglas de negocio requieren consistencia relacional. Las tablas temporales nativas de bases relacionales (como Postgres o SQL Server) o colas como RabbitMQ no cumplen como almacén consultable con TTL por token.

## Decisión

Utilizar un almacén con el protocolo **Redis** (en la implementación, **Valkey**, [ADR-017](ADR-017-workspace-tooling-baseline.es.md)) para almacenar los códigos temporales con `TTL` y consumo atómico, y **PostgreSQL** como fuente de verdad para los datos maestros de identidad y estado laboral.

## Consecuencias

Se obtiene expiración nativa y baja latencia para tokens efímeros sin contaminar las tablas transaccionales con rotaciones constantes, a cambio de operar Redis como componente adicional.
