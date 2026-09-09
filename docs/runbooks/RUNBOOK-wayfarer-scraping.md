# RUNBOOK -- Scraping de Pokeparadas y Gimnasios via Wayfarer

**Ultima ejecucion:** 2026-09-08 -- CDMX 63,002 pokestops + 10,521 gyms
**Tiempo estimado:** 20-40 min por ciudad (25km radio)
**Costo Firebase:** ~$0.04 USD por ciudad (73k writes)

---

## Prerequisitos

- Cuenta de Pokemon GO nivel 35+ (para acceder a Wayfarer)
- Cuenta `gogosarul010713@gmail.com` ya tiene acceso
- `.env.serviceAccountKey.json` en la raiz del proyecto (credenciales Firebase Admin)

---

## Paso 1 -- Abrir Wayfarer logueado

1. Abre Chrome con el perfil **Freya** (gogosarul010713)
2. Ve a `https://wayfarer.scopely.com/new/mapview`
3. Verifica que el mapa muestre puntos rojos (pokeparadas/wayspots)
4. Abre DevTools (`F12`) y ve a **Console**

---

## Paso 2 -- Correr el script de scraping en Console

Copia y pega el siguiente script completo en la Console de Wayfarer.
Cambia `CENTER` y `RADIUS_KM` segun la ciudad que quieras scrapear.

**Ciudades de referencia:**
| Ciudad | CENTER | RADIUS_KM |
|--------|--------|-----------|
| CDMX | [19.4326, -99.1332] | 25 |
| Guadalajara | [20.6597, -103.3496] | 15 |
| Monterrey | [25.6866, -100.3161] | 15 |
| Puebla | [19.0414, -98.2063] | 10 |
| Tijuana | [32.5149, -117.0382] | 10 |

```js
(async () => {
  const CENTER = [19.4326, -99.1332]; // <-- CAMBIAR POR LA CIUDAD
  const RADIUS_KM = 25;               // <-- CAMBIAR POR EL RADIO
  const CITY_NAME = 'cdmx';           // <-- CAMBIAR (nombre del archivo de salida)
  const CHUNK = 0.055;
  const DELAY_MS = 500;

  const delta = RADIUS_KM / 111;
  const results = { pokestops: [], gyms: [] };
  const seen = new Set();

  let cells = [];
  for (let la = CENTER[0] - delta; la < CENTER[0] + delta; la += CHUNK)
    for (let lo = CENTER[1] - delta; lo < CENTER[1] + delta; lo += CHUNK)
      cells.push([+(la + CHUNK).toFixed(5), +(lo + CHUNK).toFixed(5), +la.toFixed(5), +lo.toFixed(5)]);

  console.log(`${cells.length} chunks a procesar...`);

  for (let i = 0; i < cells.length; i++) {
    const [ne0, ne1, sw0, sw1] = cells[i];
    try {
      const r = await fetch(
        `/api/v1/vault/mapview/gcs?ne=(${ne0},${ne1})&sw=(${sw0},${sw1})&cellLevel=14`,
        { headers: { 'Content-Type': 'application/json', 'x-angular': '', 'Accept': 'application/json' }, credentials: 'include' }
      );
      const data = await r.json();
      if (data?.result?.data) {
        for (const cell of data.result.data) {
          for (const poi of (cell.pois || [])) {
            if (seen.has(poi.poiId)) continue;
            seen.add(poi.poiId);
            const holo = poi.gmo?.find(g => g.gameBrand === 'HOLOHOLO' && g.status === 'ACTIVE');
            if (!holo) continue;
            const entry = { id: poi.poiId, lat: poi.latE6 / 1e6, lng: poi.lngE6 / 1e6, title: poi.title, image: poi.mainImage };
            if (holo.entity === 'POKESTOP') results.pokestops.push(entry);
            else if (holo.entity === 'GYM') results.gyms.push(entry);
          }
        }
      }
    } catch (e) {}

    if ((i + 1) % 10 === 0)
      console.log(`[${i + 1}/${cells.length}] pokestops=${results.pokestops.length} gyms=${results.gyms.length}`);

    await new Promise(r => setTimeout(r, DELAY_MS));
  }

  const blob = new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${CITY_NAME}-pois.json`;
  a.click();
  console.log(`DONE! pokestops: ${results.pokestops.length} gyms: ${results.gyms.length}`);
})();
```

**Espera hasta ver en Console:** `DONE! pokestops: XXXX gyms: XXXX`

El archivo `<ciudad>-pois.json` se descargara automaticamente a `C:\Users\geova\Downloads\`.

---

## Paso 3 -- Subir a Firestore

En la terminal del proyecto:

```bash
npx tsx scripts/upload-pois-to-firestore.ts --file "C:\Users\geova\Downloads\<ciudad>-pois.json"
```

Ejemplo para CDMX:
```bash
npx tsx scripts/upload-pois-to-firestore.ts --file "C:\Users\geova\Downloads\cdmx-pois.json"
```

**Para verificar sin subir (dry run):**
```bash
npx tsx scripts/upload-pois-to-firestore.ts --file "C:\Users\geova\Downloads\cdmx-pois.json" --dry-run
```

---

## Paso 4 -- Verificar en Firebase Console

1. Abre `console.firebase.google.com`
2. Proyecto: `weather-app-dev-f28ce`
3. Firestore -> colecciones `pokestops` y `gyms`
4. Verifica que los documentos tengan `lat`, `lng`, `title`, `type`, `source: "wayfarer"`

---

## Limitaciones conocidas

- **Wayfarer cambia el token de sesion** cada vez que cierras y abres el browser. El script funciona con la sesion activa del momento -- no hay token que guardar.
- **cellLevel=14** devuelve maximo ~300 POIs por celda. El chunk de 0.055 grados (~6km) garantiza que no se pierdan datos.
- **`lowzoom` endpoint** (`/api/v1/vault/mapview/lowzoom/gcs?cellLevel=3`) devuelve solo un sample de 300 POIs globales -- NO usar para extraccion completa.
- **Node.js no funciona** para hacer las requests -- Wayfarer usa cookies httpOnly que no aparecen en `document.cookie`. El scraping debe hacerse desde el browser.
- **Frecuencia de actualizacion:** los POIs cambian poco. Con correr el runbook 1 vez al mes por ciudad es suficiente. Usar `merge: true` en el upload para no duplicar.

---

## Ciudades ya procesadas

| Ciudad | Fecha | Pokestops | Gyms | Radio |
|--------|-------|-----------|------|-------|
| CDMX | 2026-09-08 | 63,002 | 10,521 | 25km |
