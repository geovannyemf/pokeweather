#!/usr/bin/env node
/**
 * scripts/scrape-wayfarer-pois.ts
 * Extrae pokeparadas y gimnasios de la API interna de Wayfarer (Scopely)
 * y los guarda en Firestore coleccion `pokestops` y `gyms`.
 *
 * Uso:
 *   npx tsx scripts/scrape-wayfarer-pois.ts --city cdmx
 *   npx tsx scripts/scrape-wayfarer-pois.ts --city guadalajara
 *   npx tsx scripts/scrape-wayfarer-pois.ts --lat 19.43 --lng -99.13 --radius 10
 *
 * Requiere:
 *   WAYFARER_XSRF_TOKEN en .env.local  (copiar de DevTools -> Console -> document.cookie)
 *   WAYFARER_COOKIES en .env.local     (copiar de DevTools -> Console -> document.cookie completo)
 *   .env.serviceAccountKey.json        (credenciales Firebase Admin)
 */

import admin from 'firebase-admin'
import fs from 'fs'
import path from 'path'
import https from 'https'

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────────────────────────────────────

const WAYFARER_HOST = 'wayfarer.scopely.com'
const CELL_LEVEL = 14       // nivel S2 -- area ~600m x 600m por celda
const DELAY_MS = 800        // delay entre requests para no ser bloqueado
const GAME_BRAND = 'HOLOHOLO' // Pokemon GO

// Ciudades predefinidas [lat_centro, lng_centro, radio_km]
const CITIES: Record<string, [number, number, number]> = {
  cdmx:        [19.4326, -99.1332, 25],
  guadalajara: [20.6597, -103.3496, 15],
  monterrey:   [25.6866, -100.3161, 15],
  puebla:      [19.0414, -98.2063, 10],
  tijuana:     [32.5149, -117.0382, 10],
}

// ─────────────────────────────────────────────────────────────────────────────
// ARGS
// ─────────────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2)
const cityArg = args[args.indexOf('--city') + 1]
const latArg = args[args.indexOf('--lat') + 1]
const lngArg = args[args.indexOf('--lng') + 1]
const radiusArg = args[args.indexOf('--radius') + 1]

let centerLat: number, centerLng: number, radiusKm: number

if (cityArg && CITIES[cityArg]) {
  [centerLat, centerLng, radiusKm] = CITIES[cityArg]
  console.log(`Ciudad: ${cityArg} | centro: ${centerLat}, ${centerLng} | radio: ${radiusKm}km`)
} else if (latArg && lngArg) {
  centerLat = parseFloat(latArg)
  centerLng = parseFloat(lngArg)
  radiusKm = radiusArg ? parseFloat(radiusArg) : 10
  console.log(`Coordenadas: ${centerLat}, ${centerLng} | radio: ${radiusKm}km`)
} else {
  console.error('Uso: --city <nombre> | --lat <lat> --lng <lng> [--radius <km>]')
  console.error('Ciudades disponibles:', Object.keys(CITIES).join(', '))
  process.exit(1)
}

// ─────────────────────────────────────────────────────────────────────────────
// LEER COOKIES DE .env.local
// ─────────────────────────────────────────────────────────────────────────────

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) throw new Error('.env.local no encontrado')
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n')
  const env: Record<string, string> = {}
  for (const line of lines) {
    const [k, ...v] = line.split('=')
    if (k && v.length) env[k.trim()] = v.join('=').trim()
  }
  return env
}

const env = loadEnv()
const XSRF_TOKEN = env['WAYFARER_XSRF_TOKEN']
const COOKIES = env['WAYFARER_COOKIES']

if (!XSRF_TOKEN || !COOKIES) {
  console.error(`
ERROR: Faltan variables en .env.local

Agrega estas dos lineas a tu .env.local (copiar de DevTools Console en Wayfarer):

WAYFARER_XSRF_TOKEN=<valor de XSRF-TOKEN en document.cookie>
WAYFARER_COOKIES=<todo el string de document.cookie>

Como obtenerlas:
1. Abre Wayfarer logueado en Chrome
2. Abre DevTools -> Console
3. Corre: console.log(document.cookie)
4. Copia el resultado completo a WAYFARER_COOKIES
5. Copia solo el valor de XSRF-TOKEN a WAYFARER_XSRF_TOKEN
`)
  process.exit(1)
}

// ─────────────────────────────────────────────────────────────────────────────
// FIREBASE INIT
// ─────────────────────────────────────────────────────────────────────────────

function initFirebase() {
  const saPath = path.resolve(process.cwd(), '.env.serviceAccountKey.json')
  if (!fs.existsSync(saPath)) throw new Error('.env.serviceAccountKey.json no encontrado')
  const sa = JSON.parse(fs.readFileSync(saPath, 'utf-8'))
  admin.initializeApp({ credential: admin.credential.cert(sa) })
  return admin.firestore()
}

// ─────────────────────────────────────────────────────────────────────────────
// GRID DE CHUNKS (~6km x 6km cada uno, el servidor subdivide en S2)
// ─────────────────────────────────────────────────────────────────────────────

// Chunks de ~6km -- el servidor devuelve multiples celdas S2 nivel 14 por chunk
const CHUNK_SIZE_DEG = 0.055 // ~6km en grados

function buildGrid(lat: number, lng: number, radiusKm: number) {
  const deltaLat = radiusKm / 111
  const deltaLng = radiusKm / (111 * Math.cos((lat * Math.PI) / 180))

  const minLat = lat - deltaLat
  const maxLat = lat + deltaLat
  const minLng = lng - deltaLng
  const maxLng = lng + deltaLng

  const cells: Array<{ ne: [number, number]; sw: [number, number] }> = []

  for (let la = minLat; la < maxLat; la += CHUNK_SIZE_DEG) {
    for (let lo = minLng; lo < maxLng; lo += CHUNK_SIZE_DEG) {
      cells.push({
        ne: [+(la + CHUNK_SIZE_DEG).toFixed(6), +(lo + CHUNK_SIZE_DEG).toFixed(6)],
        sw: [+la.toFixed(6), +lo.toFixed(6)],
      })
    }
  }

  return cells
}

// ─────────────────────────────────────────────────────────────────────────────
// REQUEST A WAYFARER
// ─────────────────────────────────────────────────────────────────────────────

interface WayfarerPOI {
  poiId: string
  latE6: number
  lngE6: number
  title?: string
  description?: string
  address?: string
  mainImage?: string
  isCommunityContributed?: boolean
  gmo?: Array<{ gameBrand: string; entity: string; status: string }>
}

function fetchCell(ne: [number, number], sw: [number, number]): Promise<WayfarerPOI[]> {
  return new Promise((resolve) => {
    const qs = `ne=(${ne[0]},${ne[1]})&sw=(${sw[0]},${sw[1]})&cellLevel=${CELL_LEVEL}`
    const options = {
      hostname: WAYFARER_HOST,
      path: `/api/v1/vault/mapview/gcs?${qs}`,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-angular': '',
        'Accept': 'application/json, text/plain, */*',
        'X-XSRF-TOKEN': XSRF_TOKEN,
        'Cookie': COOKIES,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://wayfarer.scopely.com/new/mapview',
      },
    }

    const req = https.request(options, (res) => {
      let body = ''
      res.on('data', (d) => (body += d))
      res.on('end', () => {
        try {
          const json = JSON.parse(body)
          if (process.env.DEBUG) console.log('RAW:', JSON.stringify(json).substring(0, 400))
          if (json?.result?.success && json.result.data) {
            const pois: WayfarerPOI[] = []
            for (const cell of json.result.data) {
              if (cell.pois) pois.push(...cell.pois)
            }
            resolve(pois)
          } else {
            if (process.env.DEBUG) console.log('NO DATA:', json?.message || json?.code || 'unknown')
            resolve([])
          }
        } catch (e) {
          if (process.env.DEBUG) console.log('PARSE ERROR:', body.substring(0, 200))
          resolve([])
        }
      })
    })

    req.on('error', () => resolve([]))
    req.end()
  })
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

// ─────────────────────────────────────────────────────────────────────────────
// CLASIFICAR POI
// ─────────────────────────────────────────────────────────────────────────────

function classifyPOI(poi: WayfarerPOI): 'pokestop' | 'gym' | null {
  if (!poi.gmo || poi.gmo.length === 0) return null
  const holoEntry = poi.gmo.find(
    (g) => g.gameBrand === GAME_BRAND && g.status === 'ACTIVE'
  )
  if (!holoEntry) return null
  if (holoEntry.entity === 'POKESTOP') return 'pokestop'
  if (holoEntry.entity === 'GYM') return 'gym'
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const db = initFirebase()
  const grid = buildGrid(centerLat, centerLng, radiusKm)

  console.log(`Grid: ${grid.length} celdas | cellLevel=${CELL_LEVEL}`)
  console.log('Iniciando scraping...\n')

  let totalPokestops = 0
  let totalGyms = 0
  let totalSkipped = 0
  const seen = new Set<string>()

  const batch_size = 400 // Firestore max batch
  let batch = db.batch()
  let batchCount = 0

  async function flushBatch() {
    if (batchCount > 0) {
      await batch.commit()
      batch = db.batch()
      batchCount = 0
    }
  }

  for (let i = 0; i < grid.length; i++) {
    const { ne, sw } = grid[i]
    const pois = await fetchCell(ne, sw)

    for (const poi of pois) {
      if (seen.has(poi.poiId)) continue
      seen.add(poi.poiId)

      const type = classifyPOI(poi)
      if (!type) { totalSkipped++; continue }

      const doc = {
        poiId: poi.poiId,
        lat: poi.latE6 / 1_000_000,
        lng: poi.lngE6 / 1_000_000,
        title: poi.title || '',
        description: poi.description || '',
        address: poi.address || '',
        image: poi.mainImage || '',
        type,
        source: 'wayfarer',
        scrapedAt: admin.firestore.FieldValue.serverTimestamp(),
      }

      const colName = type === 'pokestop' ? 'pokestops' : 'gyms'
      const ref = db.collection(colName).doc(poi.poiId)
      batch.set(ref, doc, { merge: true })
      batchCount++

      if (type === 'pokestop') totalPokestops++
      else totalGyms++

      if (batchCount >= batch_size) await flushBatch()
    }

    if ((i + 1) % 10 === 0) {
      process.stdout.write(
        `\r[${i + 1}/${grid.length}] pokestops=${totalPokestops} gyms=${totalGyms} skipped=${totalSkipped}   `
      )
    }

    await sleep(DELAY_MS)
  }

  await flushBatch()

  console.log(`\n\nListo!`)
  console.log(`  Pokestops guardadas : ${totalPokestops}`)
  console.log(`  Gimnasios guardados : ${totalGyms}`)
  console.log(`  POIs sin HOLOHOLO   : ${totalSkipped}`)
  console.log(`  Colecciones         : pokestops / gyms en Firestore`)

  process.exit(0)
}

main().catch((e) => {
  console.error('ERROR:', e.message)
  process.exit(1)
})
