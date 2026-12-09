# TRAXI Pre-Route + FleetPredict (MVP)

Plataforma analítica de viabilidad geoespacial pre-despliegue y mantenimiento predictivo vehicular (**XGBoost + SHAP**) que opera como capa previa certificada antes del ecosistema **TRAXI** (*Traxi Business* y *Traxi Audit*) de Grupo TRAXION y Fundación TRAXION (*En Ruta por la Educación* y rutas corporativas).

## Estructura del Monorepo

```text
Traxion/
├── apps/
│   ├── api/                 # Backend FastAPI (Python 3.11) + FleetPredict (Fase 2)
│   └── web/                 # Frontend Next.js + Tailwind + shadcn/ui (Fases 3–5)
├── packages/
│   └── contracts/           # Esquemas compartidos GeoJSON / OpenAPI / OBD-II SAE J2012
├── supabase/
│   ├── config.toml          # Configuracion Supabase CLI
│   ├── migrations/
│   │   ├── 0001_extensions_and_types.sql
│   │   ├── 0002_core_tables.sql
│   │   ├── 0003_postgis_functions.sql
│   │   └── 0004_rls_and_storage.sql
│   └── seed.sql             # Datos semilla de Mexico (RN-01 a RN-06)
├── docker-compose.yml       # PostgreSQL 16 + PostGIS 3.4 + servicios app
└── .env.example             # Plantilla de variables de entorno
```

## Arranque y Verificación Local (Fase 1)

### 1. Configurar variables de entorno
```powershell
Copy-Item .env.example .env
```

### 2. Validar `docker-compose.yml` y levantar PostgreSQL + PostGIS
> Requiere **Docker Desktop** iniciado.

```powershell
docker compose config -q
docker compose up -d db
docker compose ps
```

Las 4 migraciones SQL y `supabase/seed.sql` se ejecutan automáticamente en `/docker-entrypoint-initdb.d/` al crear el volumen por primera vez.

### 3. Verificar tablas, PostGIS y Reglas de Negocio (`RN-01`..`RN-04`)

```powershell
# Conteo de las 9 tablas core + perfiles RBAC
docker exec traxi-postgis psql -U traxi_admin -d traxi_preroute -c "SELECT 'ruta_candidata' AS tabla, count(*) FROM ruta_candidata UNION ALL SELECT 'evaluacion_triangulo', count(*) FROM evaluacion_triangulo UNION ALL SELECT 'checklist_seguridad_resguardo', count(*) FROM checklist_seguridad_resguardo UNION ALL SELECT 'convenio_institucional', count(*) FROM convenio_institucional UNION ALL SELECT 'aliado_soporte', count(*) FROM aliado_soporte UNION ALL SELECT 'unidad_flota', count(*) FROM unidad_flota UNION ALL SELECT 'telemetria_obd', count(*) FROM telemetria_obd UNION ALL SELECT 'prediccion_fleetpredict', count(*) FROM prediccion_fleetpredict UNION ALL SELECT 'bitacora_decision', count(*) FROM bitacora_decision;"

# Verificar 3 aliados mas cercanos a Ruta Costa Remota (RN-02 > 50 km)
docker exec traxi-postgis psql -U traxi_admin -d traxi_preroute -c "SELECT nombre, tipo, distancia_geodesica_km, distancia_vial_estimada_km, dentro_de_cobertura FROM fn_aliados_mas_cercanos('66666666-6666-4666-8666-666666666603', 3, true);"

# Verificar inmutabilidad de bitacora_decision (RN-03 — debe fallar con error 42501)
docker exec traxi-postgis psql -U traxi_admin -d traxi_preroute -c "UPDATE bitacora_decision SET justificacion_detalle = 'intento_edicion';"

# Verificar degradacion automatica > 90 dias (RN-04 — Ruta Norte Historica)
docker exec traxi-postgis psql -U traxi_admin -d traxi_preroute -c "SELECT * FROM fn_aplicar_vigencia_90_dias();"
```

### 4. Uso opcional con Supabase Cloud / CLI
Si conectas un proyecto Supabase remoto, configura en `.env`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL`

Y aplica las migraciones en orden (`0001` a `0004`) seguidas de `supabase/seed.sql` vía Supabase CLI (`supabase db push`) o SQL Editor.
