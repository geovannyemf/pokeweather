# DEC-POI-001 -- Estrategia de capa geo: pokestops y gyms

**Fecha:** 2026-09-09
**Branch:** feature/pokestops-gyms-mapping
**Estado:** APROBADA
**Plan relacionado:** docs/plans/PLAN-2026-09-09-pokestops-gyms-layer.md

---

## Decision

Usar **snapshot estatico particionado por celda S2 nivel 10 + cache idb-keyval + Supercluster + Leaflet nativo** para renderizar pokestops y gyms en el mapa.

Se descarto: Firestore query dinamica por bounding box en cada movimiento del mapa.

---

## Contexto

- 63,002 pokestops y 10,521 gyms de CDMX en Firestore DEV (`weather-app-dev-f28ce`)
- Los POIs son datos casi estaticos (los pokestops no se mueven)
- El repo ya tiene `s2Service.ts` (nivel 10), `cacheService.ts` (idb-keyval con TTL), y `s2-geometry` instalado
- Total del dataset: ~4 MB (~60 bytes por documento)

---

## Opciones evaluadas

| Opcion | Descripcion | Descartada por |
|--------|-------------|----------------|
| A. Firestore bbox dinamico | Query por `lat/lng` en cada `moveend` | Paga reads repetidos por datos que no cambian. 63k docs x N paneos = factura alta |
| **B. Snapshot S2 + idb-keyval** | Export por celda S2, cache IndexedDB, render con Supercluster | **ELEGIDA** |
| C. Migrar a PostGIS/Supabase | DB geo dedicada | Rompe stack Firebase existente. Sobreingenieria para este volumen |

---

## Razonamiento

**1. Los datos son estaticos:** pagar una query Firestore por cada movimiento del mapa es pagar repetidamente por datos que nunca cambian. Con el patron de snapshot, el usuario descarga una celda S2 una vez y queda cacheada.

**2. El repo ya tiene las piezas:**
- `src/services/geo/s2Service.ts` -- S2 nivel 10 (el mismo nivel que usa Pokemon GO)
- `src/services/cache/cacheService.ts` -- idb-keyval con patron TTL/merge ya funcionando
- `s2-geometry` instalado como dependencia

**3. Performance de renderizado:**
- react-leaflet-cluster degrada con >10k markers DOM
- Supercluster indexa 500k puntos en 1-2s, responde queries de viewport en <1ms
- React con 40k markers es lento (~30s documentados). Leaflet nativo via `useEffect` es rapido

**4. Firestore multi-range funciona pero es terreno menos pisado:**
- Desde marzo 2024 Firestore soporta range filters en multiples campos
- La doc oficial sigue recomendando geohash, no multi-range, como solucion geo
- Cualquiera de las dos opciones (A o B) requiere agregar `s2Cell` al documento -- mejor hacerlo antes de reimportar

---

## Consecuencias

**Lo que se gana:**
- Costo de Firestore reads ~cero en produccion (solo descarga por celda, una vez por sesion)
- Render fluido con 63k+ puntos via Supercluster
- Reutiliza infraestructura existente (s2Service, cacheService)

**Lo que se cede:**
- Actualizaciones de POIs no son en tiempo real -- requieren re-exportar el snapshot y publicarlo
- Para datos de Wayfarer scrapeados en lotes, esto es irrelevante

**Deuda tecnica creada:**
- El script `scripts/upload-pois-to-firestore.ts` no guarda el campo `s2Cell` en cada documento. Hay que agregarlo antes de la proxima importacion de datos.

---

## Arquitectura resultante

```
src/
  hooks/
    pois/
      useBasePoisLayer.ts     -- cache S2, fetch snapshot, zoom guard
      usePokestopsLayer.ts    -- extiende base, coleccion 'pokestops'
      useGymsLayer.ts         -- extiende base, coleccion 'gyms'
  components/map/
    PokestopLayer.tsx         -- Leaflet nativo, Supercluster, useMapEvents
    GymLayer.tsx              -- idem
  services/
    pois/
      poisService.ts          -- fetch snapshot JSON por celda S2, wrappea cache

store/useStore.ts             -- solo agrega: activeLayers.pokestops, activeLayers.gyms
```

---

## Fuentes del analisis

- Agente Strategist (2026-09-09): comparacion Firebase bbox vs snapshot S2 vs PostGIS
- Agente Arquitecto (2026-09-09): patron de hooks, cache useRef vs idb-keyval, Zustand scope
- [Geo queries Firestore](https://firebase.google.com/docs/firestore/solutions/geoqueries)
- [Supercluster -- 6M puntos a 60fps](https://blog.mapbox.com/clustering-millions-of-points-on-a-map-with-supercluster-272046ec5c97)
- [Leaflet performance en React](https://andrejgajdos.com/leaflet-developer-guide-to-high-performance-map-visualizations-in-react/)
