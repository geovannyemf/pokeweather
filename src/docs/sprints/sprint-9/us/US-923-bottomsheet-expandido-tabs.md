# US-923 -- BottomSheet expandido muestra lista con tabs Clima / Nidos

**Sprint:** 9
**Story Points:** 2
**Priority:** High
**Status:** Done -- verificado sin cambios
**Dependencies:** --

---

## User Story

> As a mobile user, I want to see my cities list organized by Clima and Nidos when I expand the bottom sheet, so that I can switch between both views without leaving the map.

---

## Problem

En mobile el BottomSheet contiene el LocationFeed, pero no esta claro si los tabs Clima/Nidos del feed funcionan correctamente dentro del sheet en todos sus estados (colapsado, medio, expandido).

---

## Acceptance Criteria

- [x] Al expandir el BottomSheet, el LocationFeed es visible con sus secciones Clima y Nidos
- [x] El filtrado funciona correctamente (controlado por activeLayers en el store, no por el sheet)
- [x] La lista hace scroll interno sin que el sheet entero se desplace (bs-content: overflow-y:auto, min-height:0)
- [x] El handle de arrastre permanece visible en todos los estados del sheet (flex-shrink:0)

---

## Files to Modify

| File | Action |
|------|--------|
| `src/components/BottomSheet/BottomSheet.tsx` | Verificar que el contenido interno hace scroll sin interferir con el drag del handle |
| `src/components/Sidebar/LocationFeed.tsx` | Verificar que los tabs funcionan cuando el componente esta dentro del BottomSheet |

---

## Notes

Los "tabs" del mockup son secciones sticky (lf-group) controladas por activeLayers del store. No son tabs interactivos -- son grupos colapsables por capa. El BottomSheet ya tiene la estructura CSS correcta para scroll interno independiente del drag. Verificado por auditoria de codigo el 2026-09-06. Sin cambios necesarios.
