---
name: claude-code-snapshot
description: Genera un snapshot del proyecto en formato TOON (.toon) optimizado para LLMs — ahorra ~40% tokens vs JSON. Mapea rutas, modulos, servicios, componentes y dependencias. Usa /claude-code-snapshot para generar, /snapshot-link para agregar referencia en CLAUDE.md.
---

# Generate Project Snapshot

Genera un snapshot del proyecto en formato TOON guardado en `.snapshot/snapshot.toon`.

## TOON Format

TOON (Token-Oriented Object Notation) optimizado para LLMs, ~40% menos tokens que JSON.

**Sintaxis:**
- Indentacion = estructura anidada
- `[N]` = longitud de array
- `{field1,field2}` = encabezados de columna
- Valores multiples separados por `|`

## Abreviaturas

| Abrev | Significado | Abrev | Significado |
|-------|-------------|-------|-------------|
| proj | project | m | modules |
| desc | description | r | routes |
| tech | tech_stack | cfg | config |
| fw | framework | ctrl | controllers |
| svc | services | cmp | components |
| repo | repositories | tbl | table |

## Flujo de ejecucion

### Step 1: Preparar directorio

Verificar/crear `.snapshot/` en la raiz del proyecto.

### Step 2: Detectar arquitectura

| Tipo de proyecto | Archivo de deteccion |
|-----------------|---------------------|
| JS/TS Monorepo | `pnpm-workspace.yaml`, `lerna.json`, `workspaces` |
| Multi-modulo Java | `settings.gradle` con `include` |
| Multi-proyecto .NET | `*.sln` con multiples `*.csproj` |

Decidir `split`:
- `none`: proyecto normal (usar este para React/Vite)
- `projects`: arquitectura multi-proyecto (2+ subproyectos)
- `modules`: proyecto grande (50+ modulos)

### Step 3: Escanear proyecto

- Identificar rutas (URL -> handler -> db -> template)
- Identificar modulos y dependencias
- Encontrar entry points

**Ignorar:** `node_modules/`, `vendor/`, `build/`, `dist/`, `.git/`, `.snapshot/`, `__pycache__/`

### Step 4: Generar snapshot.toon

**Modo `split: none`** (React/Vite/proyectos normales):

Crear `.snapshot/snapshot.toon`:

```toon
proj: project-name
desc: short desc
v: 1.0
ts: 2025-01-01T00:00:00Z
split: none
tech:
  lang: TypeScript
  fw: React + Vite
  db: IndexedDB
entry: src/main.tsx
r[3]{route,handler,tables,tpl}:
  /,App,,MainLayout
  /map,MapView,,MapLayout
  /nests,NestDetail,,NestLayout
m.cmp[4]{name,path,desc,deps}:
  MapView,src/components/Map/MapView.tsx,mapa principal,useStore|useWeather
  NestCard,src/components/Nests/NestCard.tsx,tarjeta nido,useStore
  Sidebar,src/components/Sidebar,panel lateral,useWeather
  Header,src/components/Header,navegacion,useStore
m.svc[3]{name,path,desc,deps}:
  weather,src/services/weather,AccuWeather API,cache
  cache,src/services/cache,IndexedDB wrapper,idb-keyval
  firebase,src/services/firebase,Firestore nidos,firebase
m.store[1]{name,path,desc,deps}:
  useStore,src/store/useStore.ts,estado global,zustand
cfg[3]: package.json,vite.config.ts,.env
patterns[3]: Zustand store,IndexedDB cache,Progressive loading
```

### Step 5: Mostrar resumen

```
Snapshot generado:

.snapshot/snapshot.toon
- components: X
- services: X
- routes: X
```

## Notas

1. **Descripcion breve** — ingles, lo mas corto posible (ahorra tokens)
2. **Solo lo importante** — no incluir archivos de config menores
3. **Rutas primero** — priorizar mapeo URL -> handler -> store -> componente
