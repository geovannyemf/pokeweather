# ENH-009 — Mobile Responsive Layout

**Tipo:** Enhancement / Mejora responsive
**Sprint:** 13 (planificado)
**Estado:** Pendiente

---

## Contexto

En mobile (<768px) la app muestra el sidebar ocupando toda la pantalla y el mapa no es visible. El layout desktop (sidebar + mapa lado a lado) no se adapta a pantallas pequenas.

Evidencia capturada durante validacion sandbox pre-merge (2026-08-23): vista mobile en Responsively App muestra sidebar sin mapa.

## Comportamiento esperado

- Mobile: BottomSheet con lista de ciudades/nidos, mapa ocupa pantalla completa
- Tablet: layout compacto o colapsable
- Desktop: sin cambios (funciona correctamente)

## Alcance estimado

- Revisar/activar BottomSheet existente (punto 7.2 de validacion sandbox indica que ya existe el componente)
- Ajustar breakpoints CSS del layout principal
- Validar Header en todas las vistas

## Prioridad

Baja — no bloquea merge a main ni sprint-9. Descoped conscientemente de sprint-9 y sprint-12.
