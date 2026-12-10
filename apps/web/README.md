# Routix Web — TRAXI Pre-Route + FleetPredict (`apps/web`)

Frontend con estética **Apple Liquid Glass** en **Next.js 15 (App Router)** + **React 19** + **TypeScript estricto** + **Tailwind CSS** + **Leaflet** + **Recharts**, con barra lateral colapsable de ancho completo, **Gemelo Digital SVG** de FleetPredict, mapa vial OSRM real con playback animado de despliegue, **Routix Copilot** (Gemini + motor local), Spotlight `Ctrl+K`, Quick Drawer en Dashboard, Pipeline visual `RN-06`, simuladores What-If en vivo, recomendador 1-clic de unidades y **Tour Demo Jurado (60s)**.

## Arranque Local sin Docker

```powershell
# 1. Instalar dependencias (solo la primera vez)
Push-Location apps/web
npm install

# 2. Verificar tipos y build de produccion
npx tsc --noEmit
npm run build

# 3. Iniciar servidor de desarrollo limpio en http://localhost:3000
npm run dev:clean
Pop-Location
```

> El frontend consume la API FastAPI en `NEXT_PUBLIC_API_URL` (`http://localhost:8000` por defecto) y lee automáticamente las variables públicas `NEXT_PUBLIC_*` de `.env.local` en la raíz del monorepo.
> Si `NEXT_PUBLIC_MAPBOX_TOKEN` está vacío, el mapa usa **Leaflet + Esri World Street Map / OpenStreetMap / Satélite Esri** con rutas viales OSRM sin bloqueos.
