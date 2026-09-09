#!/usr/bin/env node
/**
 * scripts/upload-pois-to-firestore.ts
 * Sube el JSON generado por el scraper del browser a Firestore.
 *
 * Uso:
 *   npx tsx scripts/upload-pois-to-firestore.ts --file cdmx-pois.json
 *   npx tsx scripts/upload-pois-to-firestore.ts --file cdmx-pois.json --dry-run
 *
 * Requiere:
 *   .env.serviceAccountKey.json (credenciales Firebase Admin)
 */

import admin from 'firebase-admin'
import fs from 'fs'
import path from 'path'

const args = process.argv.slice(2)
const fileArg = args[args.indexOf('--file') + 1]
const dryRun = args.includes('--dry-run')

if (!fileArg) {
  console.error('Uso: --file <ruta-al-json>')
  process.exit(1)
}

const filePath = path.resolve(process.cwd(), fileArg)
if (!fs.existsSync(filePath)) {
  console.error(`Archivo no encontrado: ${filePath}`)
  process.exit(1)
}

function initFirebase() {
  const saPath = path.resolve(process.cwd(), '.env.serviceAccountKey.json')
  if (!fs.existsSync(saPath)) throw new Error('.env.serviceAccountKey.json no encontrado')
  const sa = JSON.parse(fs.readFileSync(saPath, 'utf-8'))
  admin.initializeApp({ credential: admin.credential.cert(sa) })
  return admin.firestore()
}

async function main() {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
  const pokestops: any[] = raw.pokestops || []
  const gyms: any[] = raw.gyms || []

  console.log(`Archivo: ${fileArg}`)
  console.log(`Pokestops: ${pokestops.length} | Gimnasios: ${gyms.length}`)
  if (dryRun) { console.log('DRY RUN -- no se escribe nada'); process.exit(0) }

  const db = initFirebase()
  const ts = admin.firestore.FieldValue.serverTimestamp()
  const BATCH_SIZE = 400

  async function uploadCollection(items: any[], colName: string, type: string) {
    let count = 0
    let batch = db.batch()
    let batchCount = 0

    for (const item of items) {
      const ref = db.collection(colName).doc(item.id)
      batch.set(ref, {
        poiId: item.id,
        lat: item.lat,
        lng: item.lng,
        title: item.title || '',
        image: item.image || '',
        type,
        source: 'wayfarer',
        uploadedAt: ts,
      }, { merge: true })

      batchCount++
      count++

      if (batchCount >= BATCH_SIZE) {
        await batch.commit()
        batch = db.batch()
        batchCount = 0
        process.stdout.write(`\r  ${colName}: ${count}/${items.length}   `)
      }
    }

    if (batchCount > 0) await batch.commit()
    console.log(`\r  ${colName}: ${count} documentos subidos`)
  }

  await uploadCollection(pokestops, 'pokestops', 'pokestop')
  await uploadCollection(gyms, 'gyms', 'gym')

  console.log('\nListo! Datos en Firestore colecciones: pokestops / gyms')
  process.exit(0)
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1) })
