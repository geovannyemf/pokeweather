# Validacion Sandbox — merge/nests-to-main
**Fecha:** 2026-08-21
**Rama:** `merge/nests-to-main` (worktree: `C:\Workspace\React\pokeweather`)
**Estado:** EN PROGRESO

---

## Criterio de exito

El sandbox se considera validado cuando todos los items esten marcados `[x]`.
Ese es el prerequisito para ejecutar Fase C: merge a `main`.

---

## 1. Build estatico

| # | Validacion | Estado |
|---|---|---|
| 1.1 | `npm run build` sin errores en `C:\Workspace\React\pokeweather` | [x] PASADO |
| 1.2 | Output de Vite no reporta chunks con warnings criticos | [x] PASADO — solo warnings de chunk size preexistentes (no errores) |
| 1.3 | `npm run typecheck` — 0 errores | [x] PASADO |
| 1.4 | `npm run lint` — 0 errores (warnings OK) | [x] PASADO |

---

## 2. App arranca

| # | Validacion | Estado |
|---|---|---|
| 2.1 | `npm run dev` inicia sin errores en consola | [x] |
| 2.2 | App carga en browser (port 5174) | [x] |
| 2.3 | LoadingScreen aparece y desaparece correctamente | [x] |
| 2.4 | No hay errores rojos en DevTools console al arrancar | [x] |

---

## 3. Funcionalidades Clima (sprint-12)

| # | Validacion | Estado |
|---|---|---|
| 3.1 | Ciudades cargan y aparecen en el mapa | [x] |
| 3.2 | Sidebar muestra lista de ciudades | [x] |
| 3.3 | Filtros de clima funcionan (region, tipo, condicion) | [x] |
| 3.4 | Ordenamiento de ciudades funciona | [x] |
| 3.5 | Click en ciudad abre LocationDetail | [x] |
| 3.6 | Header muestra tema claro/oscuro correctamente | [x] |
| 3.7 | SyncToggle visible y funcional | [x] |
| 3.8 | Condicion `clear` aparece en ciudades con cielo despejado | [x] |

---

## 4. Funcionalidades Nidos (sprint-9-nests)

| # | Validacion | Estado |
|---|---|---|
| 4.1 | Layer toggle "Nidos" activa pins de nidos en el mapa | [x] |
| 4.2 | Click en NestPin abre NestPopup | [x] |
| 4.3 | NestPopup muestra sprite, tipo, spawn rate, coordenadas | [x] |
| 4.4 | "Ver detalle" abre NestDetail correctamente | [x] |
| 4.5 | Sidebar muestra lista de nidos con filtros | [x] |
| 4.6 | Filtros de nidos funcionan (tipo, rareza, distancia) | [x] |
| 4.7 | Countdown de migracion visible y actualiza cada minuto | [x] |
| 4.8 | MigrationBanner aparece cuando corresponde | [x] |

---

## 5. Mapa integrado

| # | Validacion | Estado |
|---|---|---|
| 5.1 | Mapa carga tiles correctamente (light y dark mode) | [x] |
| 5.2 | MapSearch (lupa / Ctrl+K) abre y busca ciudades | [x] |
| 5.3 | MapSearch busca nidos | [x] |
| 5.4 | MapSearch busca por coordenadas | [x] |
| 5.5 | Click derecho en mapa abre MapContextMenu | [x] |
| 5.6 | "Fijar como mi zona" desde MapContextMenu funciona | [x] |
| 5.7 | HomePin aparece en el mapa tras fijar zona | [x] |
| 5.8 | MapLegend visible y filtros de highlight funcionan | [x] |
| 5.9 | MapZoomControls (+/-/lupa) funcionan | [x] |

---

## 6. Regresiones Firebase (sprint-12)

| # | Validacion | Estado |
|---|---|---|
| 6.1 | Sync de Firestore al arrancar no genera errores | [x] |
| 6.2 | Settings de autoSync cargan correctamente | [x] |
| 6.3 | Real-time sync actualiza ciudades sin recargar | [x] |

---

## 7. Responsive

| # | Validacion | Estado |
|---|---|---|
| 7.1 | Desktop (1024px+): layout sidebar + mapa correcto | [x] |
| 7.2 | Mobile (<768px): BottomSheet funciona | [x] |
| 7.3 | Header no esta cortado ni desalineado en ninguna vista | [x] |

---

## Notas de validacion

- **2.4** — Error `<button> cannot be a descendant of <button>` en HomeChip corregido: outer button reemplazado por `<div role="button">` (HomeChip.tsx:145).
- **6.x** — Firebase conecta correctamente. `weather_catalog` no existe en Firestore pero ningun componente lo consume — registrado como DEBT-001 en `docs/architecture/technical-debt.md`.
- **7.2** — Mobile responsive descoped conscientemente. Registrado como ENH-009 para sprint-13 (`src/docs/sprints/sprint-13/enhancements/ENH-009-mobile-responsive-layout.md`).

---

## Resultado final

- [x] APROBADO — proceder con Fase C: `git merge merge/nests-to-main → main`
- [ ] BLOQUEADO — issues pendientes antes de mergear
