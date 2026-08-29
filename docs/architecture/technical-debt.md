# Technical Debt

---

## DEBT-001 — weatherCatalogService sin consumidores

**Fecha:** 2026-08-23
**Sprint detectado:** sprint-9-nests (validacion sandbox pre-merge)
**Severidad:** Baja

**Descripcion:**
`src/services/firebase/weatherCatalogService.ts` existe y es re-exportado en `src/services/firebase/index.ts`, pero ningun componente ni store lo importa o invoca.

Ademas, los documentos de Firestore que consume (`weather_catalog/conditions`, `weather_catalog/type_mapping`, `weather_catalog/rules`) no existen en la base de datos.

**Impacto actual:** Ninguno en runtime. El servicio es dead code.

**Accion sugerida:** Eliminar `weatherCatalogService.ts` y su re-export en `index.ts`, o seedear los documentos en Firestore si la funcionalidad es necesaria (US-802).

**Bloquea merge:** No
