# TRAXI Pre-Route + FleetPredict Web (`apps/web`)

Frontend en **Next.js 15 (App Router)** + **React 19** + **TypeScript estricto** + **Tailwind CSS** + **Leaflet** + **Recharts**.

## Arranque Local sin Docker (Fase 3)

```powershell
# 1. Instalar dependencias (solo la primera vez)
Push-Location apps/web
npm install

# 2. Verificar tipos y build de produccion
npx tsc --noEmit
npm run build

# 3. Iniciar servidor de desarrollo en http://localhost:3000
npm run dev
Pop-Location
```

> El frontend consume la API FastAPI en `NEXT_PUBLIC_API_URL` (`http://localhost:8000` por defecto) y lee automáticamente las variables públicas `NEXT_PUBLIC_*` de `.env.local` en la raíz del monorepo.
> Si `NEXT_PUBLIC_MAPBOX_TOKEN` está vacío, el mapa usa **Leaflet + Carto Positron / OpenStreetMap** sin bloqueos.
