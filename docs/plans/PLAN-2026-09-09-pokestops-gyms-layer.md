# PLAN-2026-09-09 -- Capa de pokestops y gyms en el mapa

**Fecha:** 2026-09-09
**Branch:** feature/pokestops-gyms-mapping
**Estado:** LISTO PARA IMPLEMENTAR
**Decision:** docs/decisions/DEC-POI-001-geo-layer-strategy.md
**Snapshot tecnico:** .claude/snapshot.md

---

## Objetivo

Mostrar 63,002 pokestops y 10,521 gyms de CDMX en el mapa Leaflet de la app. Carga rapida, sin saturar el mapa, sin pagar reads de Firestore en cada movimiento.

---

## Estrategia elegida

**Snapshot estatico por celda S2 nivel 10 + idb-keyval + Supercluster + Leaflet nativo**

Ver razonamiento completo en `DEC-POI-001-geo-layer-strategy.md`.

---

## Estado actual (antes de implementar)

- [x] Datos en Firestore DEV: `pokestops` (63,002) y `gyms` (10,521)
- [x] `s2Service.ts` disponible (nivel 10, mismo que Pokemon GO)
- [x] `cacheService.ts` disponible (idb-keyval con TTL)
- [x] `s2-geometry` instalado
- [ ] Campo `s2Cell` NO existe en los documentos de Firestore -- deuda pendiente
- [ ] Ningun componente de mapa para POIs existe todavia

---

## Fases de implementacion

### Fase 0 -- Prerequisito: agregar s2Cell al script de upload

**Archivo:** `scripts/upload-pois-to-firestore.ts`

Agregar campo `s2Cell` calculado con `getS2Key(lat, lng)` en cada documento antes de subir.
Este campo es la key de particion para el sistema de cache.

**IMPORTANTE:** No reimportar datos todavia, solo modificar el script para cuando se vuelva a usar.

---

### Fase 1 -- Export de snapshot JSON por celda S2

**Archivo nuevo:** `scripts/export-pois-to-storage.ts`

- Leer todos los documentos de Firestore (`pokestops` + `gyms`)
- Agrupar por celda S2 nivel 10 (`getS2Key`)
- Generar un JSON por celda: `pokestops_{s2cell}.json`, `gyms_{s2cell}.json`
- Subir a Firebase Storage (bucket DEV)
- Estructura del JSON por celda:
```json
[
  { "poiId": "...", "lat": 19.43, "lng": -99.13, "title": "...", "type": "pokestop" },
  ...
]
```

**Criterio de exito:** archivos JSON accesibles via URL publica en Firebase Storage.

---

### Fase 2 -- Servicio de fetch de POIs

**Archivo nuevo:** `src/services/pois/poisService.ts`

- `fetchPoisByS2Cell(s2Cell: string, type: 'pokestop' | 'gym'): Promise<POI[]>`
- Primero busca en cache (idb-keyval via `cacheService`)
- Si no hay cache, descarga el JSON desde Firebase Storage
- Guarda en cache con TTL de 24h
- Retorna array de POIs

**Tipo POI:**
```ts
interface POI {
  poiId: string
  lat: number
  lng: number
  title: string
  type: 'pokestop' | 'gym'
  image?: string
}
```

---

### Fase 3 -- Hooks especializados

**Archivos nuevos:**
- `src/hooks/pois/useBasePoisLayer.ts`
- `src/hooks/pois/usePokestopsLayer.ts`
- `src/hooks/pois/useGymsLayer.ts`

`useBasePoisLayer(collection: 'pokestops' | 'gyms')`:
- Escucha `moveend` del mapa via `useMapEvents`
- Calcula celdas S2 nivel 10 del bounding box visible
- Solo actua si zoom >= 14
- Consulta `poisService` por celda (respeta cache)
- Deduplica POIs ya cargados (via `useRef<Set<string>>`)
- Retorna `{ pois: POI[], loading: boolean, error: Error | null }`

`usePokestopsLayer` y `useGymsLayer` son wrappers de una linea que llaman al base con su coleccion.

---

### Fase 4 -- Componentes de mapa

**Archivos nuevos:**
- `src/components/map/PokestopLayer.tsx`
- `src/components/map/GymLayer.tsx`

Patron: subcomponente funcional dentro del `MapContainer` (igual que `NestPin`, `MapPin` existentes).

Usa `usePokestopsLayer` / `useGymsLayer` para obtener los POIs.
Renderiza con **Leaflet nativo** via `useEffect` (NO un marker React por punto):
```ts
useEffect(() => {
  const cluster = new Supercluster({ radius: 60, maxZoom: 16 })
  cluster.load(pois.map(toGeoJSON))
  // renderiza markers imperativa via L.marker / L.circleMarker
}, [pois])
```

Zoom < 14: no renderiza nada.

---

### Fase 5 -- Integracion en MapView y Store

**Archivo:** `src/store/useStore.ts`
Agregar en `activeLayers`: `pokestops: boolean`, `gyms: boolean`

**Archivo:** `src/components/map/MapView.tsx` (o equivalente)
Agregar `<PokestopLayer />` y `<GymLayer />` dentro del `MapContainer`, condicionados a `activeLayers.pokestops` y `activeLayers.gyms`.

---

### Fase 6 -- UI de toggle

Agregar toggle en el panel de capas existente para activar/desactivar pokestops y gyms.

---

## Criterios de exito

- [ ] Al zoom >= 14 se ven markers de pokeparadas y gyms en CDMX
- [ ] Al mover el mapa NO hay nuevas requests si la celda ya fue cargada
- [ ] Al hacer zoom out (< 14) los markers desaparecen
- [ ] Con 1000+ markers visibles el mapa no se traba
- [ ] El toggle de capas funciona

---

## Dependencias nuevas necesarias

```bash
npm install supercluster @types/supercluster
```

`react-leaflet-cluster` NO se usa -- Supercluster directo con Leaflet nativo.

---

## Archivos que NO se tocan

- `src/services/geo/s2Service.ts` -- se usa tal cual
- `src/services/cache/cacheService.ts` -- se usa tal cual
- `scripts/upload-pois-to-firestore.ts` -- solo agregar campo `s2Cell`, no reimportar

---

## Orden de implementacion recomendado

1. Fase 0 (modificar script, 15 min)
2. Fase 1 (script de export a Storage, 1h)
3. Fase 2 (poisService, 30 min)
4. Fase 3 (hooks, 45 min)
5. Fase 4 (componentes Leaflet, 1h)
6. Fase 5 (integracion MapView + Store, 30 min)
7. Fase 6 (toggle UI, 15 min)

**Estimado total:** ~4h

---

## Referencias

- Decision: `docs/decisions/DEC-POI-001-geo-layer-strategy.md`
- Snapshot tecnico: `.claude/snapshot.md`
- Runbook scraping: `docs/runbooks/RUNBOOK-wayfarer-scraping.md`
- Firebase DEV: `weather-app-dev-f28ce`
- s2Service: `src/services/geo/s2Service.ts`
- cacheService: `src/services/cache/cacheService.ts`
