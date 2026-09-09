# PLAN-2026-09-08 -- radar-data-integration

**Date:** 2026-09-08
**Status:** En progreso -- Fase 1A COMPLETADA
**Ref:** DEC-001 (docs/architecture/decision-log.md)
**Runbook:** docs/runbooks/RUNBOOK-wayfarer-scraping.md

---

## Objetivo

Integrar datos de Pokemon GO en tiempo real (pokeparadas, gimnasios, raids, 100IV) a la app existente (React + Leaflet + Zustand).

---

## Fase 1 -- Pokeparadas y Gimnasios

### [COMPLETADA] Opcion 1A -- Wayfarer API intercept

**Investigacion 2026-09-08:** El repo `nileplumb/PokemonStopAndGymData` NO existe. No existe ningun dump publico gratuito y global de POIs. La fuente real es la API interna del mapa oficial de Wayfarer (Scopely/Niantic).

**Endpoint descubierto:**
```
GET https://wayfarer.scopely.com/api/v1/vault/mapview/gcs
  ?ne=(lat_norte,lng_este)
  &sw=(lat_sur,lng_oeste)
  &cellLevel=14
```

**Auth:** requiere sesion activa del browser (cookies httpOnly). No es replicable desde Node.js. Solo funciona desde el browser logueado.

**Respuesta:** JSON con array de POIs. Cada POI tiene campo `gmo` con el juego al que pertenece. Filtro para Pokemon GO: `gmo[].gameBrand === "HOLOHOLO" && gmo[].status === "ACTIVE"`.

**Entidades:** `entity: "POKESTOP"` o `entity: "GYM"`.

**Coordenadas:** `latE6 / 1_000_000` y `lngE6 / 1_000_000`.

**Lo que se hizo (2026-09-08):**
- Scraping de CDMX (radio 25km) via script JS en Console del browser
- 63,002 pokestops + 10,521 gimnasios extraidos
- Subidos a Firestore colecciones `pokestops` y `gyms`
- Scripts creados: `scripts/scrape-wayfarer-pois.ts`, `scripts/upload-pois-to-firestore.ts`

**Para replicar en otra ciudad:** ver `docs/runbooks/RUNBOOK-wayfarer-scraping.md`

**Siguiente paso de Fase 1:** componente Leaflet que query Firestore por bounding box y renderiza markers.

---

### Opcion 1B -- IITC + pogo-s2 (backup si Wayfarer cambia)

**Como funciona:** Plugin para el mapa de Ingress que exporta pokeparadas/gimnasios a JSON por el area visible.
**Repo:** `github.com/AlfonsoML-s/pogo-s2`
**Limitacion:** manual, ciudad por ciudad.

### Opcion 1C -- Comunidades locales (backup)

Grupos de Discord/Telegram con scanner Golbat propio. Se negocia acceso a su webhook o endpoint.

---

## Fase 2 -- Raids y 100IV via PoGoMapper (cobertura parcial)

**Fuente:** PoGoMapper -- servicio de escaner con suscripcion, API webhook.
**Limitacion conocida:** cobertura activa solo en Europa, USA, Canada, Australia. Mexico no cubierto aun.

**Flujo:**
```
PoGoMapper escaner --> POST webhook a Cloud Function --> Firestore --> app React (onSnapshot)
```

**Pasos tecnicos:**
1. Crear cuenta en PoGoMapper (login con Discord en pogomapper.com)
2. Confirmar precio de suscripcion
3. Cloud Function con endpoint publico que reciba POST de PoGoMapper
4. La CF valida payload y escribe en Firestore coleccion `raids` / `hundos`
5. App React usa `onSnapshot` para tiempo real
6. Mostrar con TTL (raids expiran, Pokemon desaparecen)

**Payload webhook:**
```json
{
  "type": "pokemon",
  "message": {
    "latitude": 0.0,
    "longitude": 0.0,
    "pokemon_id": 149,
    "individual_attack": 15,
    "individual_defense": 15,
    "individual_stamina": 15,
    "disappear_time": 1234567890
  }
}
```

---

## Fase 3 -- Golbat: escaner propio

**Cuando activar:** cuando PoGoMapper no tenga cobertura en zona prioritaria y haya presupuesto.

**Stack:**
```
Android (3-5 dispositivos) --> Dragonite (controlador) --> Golbat (procesador)
  --> PostgreSQL --> API REST --> app React
```

**API REST de Golbat:**
- `GET /api/pokemon?lat=&lon=&distance=`
- `GET /api/raids?lat=&lon=&distance=`
- `GET /api/gyms?lat=&lon=&distance=`

**Costos (MXN):**
| Item | Costo | Frecuencia |
|------|-------|------------|
| VPS 4GB RAM | $300-500 | Mensual |
| Dispositivos Android (3-5) | $1,500-3,000 | Una vez |
| Cuentas PGO de sacrificio | $0 + riesgo de ban | Recurrente |

---

## Estado y siguientes pasos

| Fase | Estado | Siguiente accion |
|------|--------|-----------------|
| 1A -- Pokestops/Gyms CDMX | COMPLETADA | Componente Leaflet con query Firestore |
| 1A -- Otras ciudades | PENDIENTE | Correr runbook por cada ciudad |
| 2 -- Raids/100IV | PENDIENTE | Evaluar cobertura PoGoMapper |
| 3 -- Golbat | PENDIENTE | Solo si hay presupuesto y zona sin cobertura |

**Prioridad inmediata:** implementar el componente React/Leaflet que muestra los markers desde Firestore.
