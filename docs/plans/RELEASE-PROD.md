# Release Produccion — Checklist

**Ejecutar SOLO al hacer deploy a produccion.**
No tocar antes del merge a `main` ni durante desarrollo normal.

---

## Tareas obligatorias antes de activar prod

| ID | Tarea | Tiempo est. | Estado |
|---|---|---|---|
| BL-001 | Configurar Firestore Security Rules + App Check en proyecto PROD | 2h | [ ] Pendiente |
| BL-002 | Verificar/remover `VITE_ACCUWEATHER_KEY` expuesta en Vercel Dashboard | 0.5h | [ ] Pendiente |
| US-1114 | Ocultar TestingTools en entornos Preview y Prod (condicional por env) | 0.5h | [ ] Pendiente |
| BL-010 | Agregar mas ciudades al JSON de datos | 1h | [ ] Pendiente |

---

## Notas

- BL-001: Firebase Console → Firestore → Rules. App Check requiere activar en proyecto `weather-app-prod-ef50d`.
- BL-002: Vercel Dashboard → Settings → Environment Variables. Auditar que no haya keys expuestas en vars publicas.
- US-1114: Condicionar render de `<TestingTools>` a `import.meta.env.DEV` o variable de entorno dedicada.
