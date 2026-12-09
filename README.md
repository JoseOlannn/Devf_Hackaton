# TRAXI Pre-Route + FleetPredict

**Plataforma analítica de viabilidad pre-despliegue geoespacial y mantenimiento predictivo vehicular explicable (XGBoost + SHAP)** que opera como capa previa certificada antes del ecosistema **TRAXI** (*Traxi Business* y *Traxi Audit*) de **Grupo TRAXION** y **Fundación TRAXION** (incluyendo el programa *En Ruta por la Educación* con aulas móviles y rutas corporativas).

---

## Tabla de Contenidos
1. [Propósito y Pilares del Sistema](#propósito-y-pilares-del-sistema)
2. [Arquitectura y Estructura del Monorepo](#arquitectura-y-estructura-del-monorepo)
3. [Arranque Rápido Full-Stack (Backend + Frontend SIN Docker)](#arranque-rápido-full-stack-backend--frontend-sin-docker)
4. [Todas las Alternativas de Arranque (Sin Docker y Con Docker)](#todas-las-alternativas-de-arranque-sin-docker-y-con-docker)
5. [Variables de Entorno (`.env.local` / `.env`)](#variables-de-entorno-envlocal--env)
6. [Guía de los 5 Módulos del Frontend y Demo en 60 Segundos](#guía-de-los-5-módulos-del-frontend-y-demo-en-60-segundos)
7. [Roles del Sistema (RBAC — 5 Perfiles)](#roles-del-sistema-rbac--5-perfiles)
8. [Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)](#las-6-reglas-de-negocio-inquebrantables-rn-01-a-rn-06)
9. [Modelo de Datos (PostgreSQL + PostGIS + Storage)](#modelo-de-datos-postgresql--postgis--storage)
10. [Datos Semilla y Escenarios de Demo (México)](#datos-semilla-y-escenarios-de-demo-méxico)
11. [Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)](#pipeline-machine-learning-fleetpredict-xgboost--shap)
12. [Referencia de Endpoints REST (`/api/v1`)](#referencia-de-endpoints-rest-apiv1)
13. [Pruebas Automatizadas (`pytest`, `tsc`, `next build`)](#pruebas-automatizadas-pytest-tsc-next-build)
14. [Solución de Problemas Frecuentes (Troubleshooting)](#solución-de-problemas-frecuentes-troubleshooting)
15. [Estado del Roadmap por Fases](#estado-del-roadmap-por-fases)

---

## Propósito y Pilares del Sistema

Reemplazar evaluaciones manuales y fragmentadas por un sistema auditable extremo a extremo que:
1. **Evalúa el "Triángulo No Negociable"** (Seguridad/Resguardo, Soporte Técnico/Conectividad/Energía y Acreditación Institucional INEA/INAEBA + Municipio) con scoring ponderado configurable, análisis espacial PostGIS y vetos automáticos (`RN-01`).
2. **Predice fallas mecánicas con IA explicable (`FleetPredict`)** mediante `XGBoost` + valores `SHAP` y taxonomía automotriz **OBD-II SAE J2012** sobre un horizonte de 30–90 días, bloqueando asignaciones riesgosas lejos de talleres (`RN-02`).
3. **Certifica y emite el Handoff Digital (JSON / OpenAPI / GeoJSON)** hacia **Traxi Business** y **Traxi Audit** únicamente cuando la ruta, la vigencia (< 90 días) y la unidad asignada cumplen simultáneamente los candados de seguridad (`RN-03`, `RN-04`, `RN-06`).

---

## Arquitectura y Estructura del Monorepo

```mermaid
flowchart LR
    subgraph Client["Frontend (apps/web · Next.js 15 + React 19 + Tailwind)"]
        UI["Dashboard · Mapa Leaflet (Esri/OSM) · Radar · SHAP · Comparador · Handoff PDF"]
        OFF["Borradores Campo Offline (IndexedDB + localStorage)"]
        RBAC_UI["Selector Demo RBAC (5 Roles)"]
    end

    subgraph API["Backend & ML (apps/api · FastAPI Python 3.11)"]
        TRI["Motor Triángulo No Negociable (RN-01, RN-04, RN-05)"]
        GEO["Geoespacial (PostGIS + OSRM / Fallback 1.22x)"]
        ML["FleetPredict (XGBoost + SHAP · RN-02)"]
        HAND["Gobernanza & Handoff OpenAPI + Mock (RN-03, RN-06)"]
    end

    subgraph Data["Persistencia Dual"]
        PG[("Supabase Cloud / PostgreSQL + PostGIS 9 Tablas + GIST + RLS + Storage")]
        MEM[("InMemoryRepository (Demo instantánea sin Docker ni BD)")]
    end

    UI --> TRI & GEO & ML & HAND
    OFF -. "Sync" .-> UI
    RBAC_UI --> UI
    TRI & GEO & ML & HAND --> PG
    TRI & GEO & ML & HAND -. "API_STORAGE_MODE=memory" .-> MEM
```

```text
Traxion/
├── apps/
│   ├── api/                                  # Backend FastAPI + FleetPredict (Python 3.11)
│   │   ├── app/
│   │   │   ├── auth/rbac.py                  # 5 roles RBAC (X-Demo-Role y Bearer JWT)
│   │   │   ├── db/
│   │   │   │   ├── repository.py             # PostgresRepository (PostGIS) + InMemoryRepository
│   │   │   │   └── seed_data.py              # Espejo determinístico de supabase/seed.sql
│   │   │   ├── ml/
│   │   │   │   ├── train_model.py            # Dataset sintético 1,800 reg. + XGBoost
│   │   │   │   └── artifacts/model_metadata.json
│   │   │   ├── routers/                      # auth, routes, triangle, fleet, governance, handoff
│   │   │   ├── schemas/                      # Modelos Pydantic v2 estrictos
│   │   │   ├── services/                     # geospatial, triangle_engine, fleet_ml, handoff_service
│   │   │   ├── config.py                     # Pydantic Settings (.env / .env.local)
│   │   │   └── main.py                       # App FastAPI + OpenAPI 3.1 + / + /health
│   │   ├── tests/
│   │   │   ├── conftest.py
│   │   │   └── test_business_rules.py        # 13 pruebas (RN-01..RN-06, ML, RBAC, OSRM)
│   │   ├── Dockerfile
│   │   ├── pyproject.toml
│   │   ├── README.md
│   │   └── requirements.txt
│   └── web/                                  # Frontend Next.js 15 App Router (TypeScript estricto)
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx                  # Dashboard Ejecutivo (/)
│       │   │   ├── rutas/page.tsx            # Módulo 1: Mapa GIS, Alta, Aliados y Ranking
│       │   │   ├── triangulo/page.tsx        # Módulo 2: Triángulo, Radar, Offline y Evidencias
│       │   │   ├── fleetpredict/page.tsx     # Módulo 3: Consola XGBoost+SHAP y RN-02
│       │   │   ├── gobernanza/page.tsx       # Módulo 4: Comparador <=4 rutas y Bitácora RN-03
│       │   │   ├── handoff/page.tsx          # Módulo 5: Candado RN-06, JSON TRAXI y Ficha PDF
│       │   │   ├── globals.css               # Tailwind + @media print para exportación PDF
│       │   │   └── layout.tsx                # Fuentes Google + RoleProvider + AppShell
│       │   ├── components/
│       │   │   ├── dashboard/                # DashboardView
│       │   │   ├── layout/                   # AppShell + RoleSwitcher (5 perfiles RBAC)
│       │   │   ├── map/                      # RouteMap + LeafletMapInner (Esri/OSM + Satélite)
│       │   │   ├── module1/                  # RoutesModuleView, RouteCreateModal, Allies, Ranking
│       │   │   ├── module2/                  # TriangleModuleView, TriangleRadarChart, Evidences
│       │   │   ├── module3/                  # FleetPredictModuleView, ShapChart, CSV/JSON, RN-02
│       │   │   ├── module4/                  # GovernanceModuleView, Comparator, DictamenModal, Audit
│       │   │   ├── module5/                  # HandoffModuleView, ExecutiveTechnicalSheet
│       │   │   └── ui/                       # Button, Card, Badge, Input, StatusBadges accesibles
│       │   ├── context/RoleContext.tsx
│       │   ├── lib/                          # api.ts, supabase.ts, offline-drafts.ts, utils.ts
│       │   └── types/api.ts
│       ├── Dockerfile
│       ├── next.config.ts                    # Lee NEXT_PUBLIC_* desde raíz (.env / .env.local)
│       ├── package.json                      # Incluye dev, dev:clean, build, typecheck
│       ├── README.md
│       └── tsconfig.json
├── packages/
│   └── contracts/
│       ├── obd2_sae_j2012_catalog.json       # Taxonomía oficial de códigos OBD-II
│       └── traxi_handoff.schema.json         # Esquema JSON OpenAPI del Handoff TRAXI
├── supabase/
│   ├── config.toml                           # Configuración Supabase CLI
│   ├── migrations/
│   │   ├── 0001_extensions_and_types.sql     # PostGIS, pgcrypto, uuid-ossp, 12 ENUMs
│   │   ├── 0002_core_tables.sql              # 9 tablas core + perfil_usuario + trigger RN-03
│   │   ├── 0003_postgis_functions.sql        # KNN aliados, cobertura, RN-04, vista resumen
│   │   └── 0004_rls_and_storage.sql          # RLS 5 roles + bucket evidencias-traxi
│   └── seed.sql                              # Datos demo de México
├── docker-compose.yml                        # Opcional: PostGIS + servicios app
├── .env.example                              # Plantilla segura sin secretos
└── README.md
```

---

## Arranque Rápido Full-Stack (Backend + Frontend SIN Docker)

Para levantar toda la plataforma en tu computadora **en menos de 2 minutos sin Docker**, abre **2 terminales** en la raíz del repositorio (`Traxion/`):

### Requisitos Previos
- **Node.js 20+** (probado con `v24.18.0`) y `npm`.
- **`uv`** (recomendado; instala Python 3.11 aislado automáticamente aunque tengas Python 3.14 en Windows) **o** Python 3.11 / 3.12 instalado.

### Terminal 1 — Levantar Backend FastAPI (`http://localhost:8000`)

#### Windows (PowerShell 5.1+)
```powershell
# 1. Crear entorno virtual Python 3.11 e instalar dependencias (solo la primera vez)
uv venv --python 3.11 apps/api/.venv
uv pip install --python apps/api/.venv/Scripts/python.exe -r apps/api/requirements.txt

# 2. Entrenar modelo XGBoost + SHAP (solo la primera vez o si limpias artifacts)
Push-Location apps/api
.\.venv\Scripts\python.exe -m app.ml.train_model

# 3. Modo Demo sin BD (o omite API_STORAGE_MODE si ya configuraste .env.local con Supabase)
$env:API_STORAGE_MODE = "memory"
$env:ENABLE_DEMO_RBAC = "true"

# 4. Iniciar servidor FastAPI
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```

#### macOS / Linux (Bash / Zsh)
```bash
uv venv --python 3.11 apps/api/.venv
uv pip install --python apps/api/.venv/bin/python -r apps/api/requirements.txt

cd apps/api
.venv/bin/python -m app.ml.train_model
API_STORAGE_MODE=memory ENABLE_DEMO_RBAC=true .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Terminal 2 — Levantar Frontend Next.js (`http://localhost:3000`)

#### Windows (PowerShell) / macOS / Linux
```powershell
cd apps/web
npm install       # Solo la primera vez
npm run dev:clean # Limpia caché .next previa y arranca Next.js en :3000
```

### URLs para Verificar que Todo Corre Bien
- **Aplicación Web Completa (Frontend)**: **`http://localhost:3000`**
- **API Raíz (`200 OK`)**: `http://localhost:8000/`
- **Documentación Interactiva Swagger (OpenAPI 3.1)**: `http://localhost:8000/docs`
- **Healthcheck**: `http://localhost:8000/health`

> En el menú lateral izquierdo del Frontend verás el indicador **`FastAPI Conectada :8000`** en verde en cuanto ambos servidores estén arriba.

---

## Todas las Alternativas de Arranque (Sin Docker y Con Docker)

### Alternativa 1 (Recomendada sin Docker) — Demo 100% Local en Memoria (`API_STORAGE_MODE=memory`)
Es la descrita en el bloque superior. No requiere PostgreSQL, Supabase ni Docker: `InMemoryRepository` carga los mismos datos de México (`5` rutas, `8` aliados, `6` unidades, bitácora) y ejecuta toda la lógica geoespacial y de ML en memoria.

### Alternativa 2 (Sin Docker) — Full-Stack Conectado a **Supabase Cloud** (PostgreSQL + PostGIS Real)
Ideal para persistencia real en la nube usando PostGIS (`ST_Distance`, `ST_DWithin`, índices `GIST`, trigger `RN-03`, RLS y bucket `evidencias-traxi`).

1. Copia la plantilla de entorno en la raíz del proyecto:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. En **Supabase Dashboard → Connect → Direct**, elige **`Session pooler`** *(compatible con redes IPv4 de Windows; evita `Direct connection` que usa IPv6)*.
3. Llena tu `.env.local` en la raíz (sin subirlo a Git):
   ```dotenv
   DATABASE_URL=postgresql://postgres.<tu-ref>:<TU_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
   API_STORAGE_MODE=auto
   NEXT_PUBLIC_SUPABASE_URL=https://<tu-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<tu_publishable_o_anon_key>
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ENABLE_DEMO_RBAC=true
   ```
   *(Si tu base en Supabase está nueva, ejecuta `supabase/migrations/0001` a `0004` y `supabase/seed.sql` en orden en el SQL Editor de Supabase).*
4. Arranca **Terminal 1 (Backend)** sin forzar `API_STORAGE_MODE=memory`:
   ```powershell
   Push-Location apps/api
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```
   *(Verás `PostgresRepository` activo; si alguna vez falla internet, `API_STORAGE_MODE=auto` hace fallback automático a memoria).*
5. Arranca **Terminal 2 (Frontend)**:
   ```powershell
   cd apps/web
   npm run dev:clean
   ```
   > `apps/web/next.config.ts` lee automáticamente las variables `NEXT_PUBLIC_*` desde `.env.local` en la raíz (nunca expone `DATABASE_URL` ni llaves privadas al navegador).

### Alternativa 3 (Sin Docker y sin `uv`) — Python `venv` + `pip` Tradicional
Si no tienes `uv` y tienes **Python 3.11 o 3.12** instalado en el sistema:

```powershell
# Terminal 1 (Backend)
py -3.11 -m venv apps/api/.venv
apps\api\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r apps/api/requirements.txt
Push-Location apps/api
python -m app.ml.train_model
$env:API_STORAGE_MODE = "memory"
uvicorn app.main:app --reload --port 8000
```
```powershell
# Terminal 2 (Frontend)
cd apps/web
npm install
npm run dev:clean
```

### Alternativa 4 (Sin Docker) — PostgreSQL + PostGIS Nativo Local
Si tienes PostgreSQL 15/16/17 + PostGIS instalados localmente:

```powershell
psql -U postgres -c "CREATE USER traxi_admin WITH PASSWORD 'traxi_dev_password_change_me';"
psql -U postgres -c "CREATE DATABASE traxi_preroute OWNER traxi_admin;"

psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0001_extensions_and_types.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0002_core_tables.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0003_postgis_functions.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0004_rls_and_storage.sql
psql -U traxi_admin -d traxi_preroute -f supabase/seed.sql
```
Luego coloca `DATABASE_URL=postgresql://traxi_admin:traxi_dev_password_change_me@localhost:5432/traxi_preroute` en `.env.local` y levanta Backend + Frontend como en la Alternativa 2.

### Alternativa 5 (Opcional) — Docker Compose
Requiere **Docker Desktop** encendido:
```powershell
Copy-Item .env.example .env
docker compose config -q
docker compose up -d db              # Solo PostgreSQL + PostGIS con migraciones y seed automáticos
# o todo el stack en contenedores:
docker compose --profile app up -d --build
```

---

## Variables de Entorno (`.env.local` / `.env`)

Plantilla completa en [.env.example](file:///c:/Users/jose.olan/Documents/Traxion/.env.example):

| Variable | Uso | Valor por Defecto / Ejemplo |
|---|---|---|
| `API_STORAGE_MODE` | `auto`, `postgres` o `memory` | `auto` (`memory` sin BD) |
| `DATABASE_URL` | URI PostgreSQL / Supabase **Session Pooler** | `postgresql://postgres.<ref>:<pass>@aws-0-...pooler.supabase.com:5432/postgres` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL pública de Supabase | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave pública moderna Supabase (`sb_publishable_...`) | `<publishable-key>` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave anónima legacy (opcional si usas publishable) | `<anon-key>` |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave administrativa backend (opcional en demo) | `<service-role-key>` |
| `SUPABASE_JWT_SECRET` | Secreto HS256 para validar Bearer JWT reales | `<jwt-secret>` |
| `NEXT_PUBLIC_API_URL` | URL del backend FastAPI para el navegador | `http://localhost:8000` |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Token Mapbox opcional (`pk....`); vacío usa Esri + OSM | `""` |
| `OSRM_BASE_URL` | Servicio OSRM público (vacío usa fallback `1.22x`) | `https://router.project-osrm.org` |
| `ROAD_DISTANCE_FALLBACK_FACTOR` | Factor multiplicador geodésico sin OSRM | `1.22` |
| `ENABLE_DEMO_RBAC` | Selector rápido de 5 roles con `X-Demo-Role` | `true` |

---

## Guía de los 5 Módulos del Frontend y Demo en 60 Segundos

### Mapa de Pantallas (`http://localhost:3000`)
- **`/` — Dashboard Ejecutivo**: 4 KPIs vivos, 3 gráficas `Recharts` (estatus de rutas, barreras `RN-01`, salud de flota) y tabla de cartera con alertas `RN-02`.
- **`/rutas` — Módulo 1 (Territorio y GIS)**: mapa Leaflet (**Esri World Street Map + OpenStreetMap fallback + Satélite Esri** sin API key), radios de cobertura, trazos hacia los **3 puntos de auxilio más cercanos**, alta de ruta con clic en mapa, catálogo de aliados con filtros y ranking social vs. viabilidad.
- **`/triangulo` — Módulo 2 (Triángulo No Negociable)**: gráfica radar Recharts, pesos configurables, checklist de seguridad y convenios `INEA`/`INAEBA`, alertas de veto `RN-01` / `RN-05`, repositorio de evidencias (`evidencias-traxi`) y modo **Campo Offline (IndexedDB)** con sincronización diferida.
- **`/fleetpredict` — Módulo 3 (IA Predictiva)**: selector de 6 unidades, inferencia `XGBoost + SHAP` (`< 70 ms`), barras de contribución SHAP, riesgo por 4 subsistemas, órdenes de servicio preventivo, carga manual o CSV/JSON OBD-II SAE J2012 y validador bloqueante **`RN-02` (> 50 km)**.
- **`/gobernanza` — Módulo 4 (Comité y Auditoría)**: comparador multicriterio de hasta **4 rutas** lado a lado, botón **Vigencia 90 Días (`RN-04`)**, modal de dictamen con justificación obligatoria (`RN-03`) y línea de tiempo inmutable con snapshot JSON.
- **`/handoff` — Módulo 5 (Integración TRAXI y PDF)**: candado **`RN-06`** en vivo, visor/copiado/descarga del payload JSON OpenAPI + GeoJSON, envío al receptor mock **Traxi Business / Audit** (folio `TRAXI-HO-...`) y **Ficha Técnica Ejecutiva exportable a PDF** (`Exportar / Imprimir Ficha PDF`).

### Guion Rápido de Demo para Hackatón (60 segs)
1. En **`/`**, muestra las 5 rutas precargadas y la población objetivo total.
2. Entra a **`/rutas`**, selecciona *Ruta 27* (Verde, 3 aliados cercanos) y luego *Ruta Costa Remota* (alerta `> 50 km`).
3. Ve a **`/triangulo`**, selecciona *Ruta Sierra Alta* (`81.4/100` pero **Veto `RN-01` Rojo** por alerta `Alto` sin patio nocturno); activa **Simular Offline**, edita un check y sincronízalo al volver en línea.
4. Ve a **`/fleetpredict`**, selecciona `AM-103` (`Alto`) para ver los factores **SHAP** y comprueba el bloqueo **`RN-02` (`422`)** contra *Ruta Costa Remota*.
5. Ve a **`/gobernanza`**, compara las 4 rutas, pulsa **Ejecutar Vigencia 90 Días (`RN-04`)** para ver degradarse a *Ruta Norte Histórica*, y revisa la bitácora inmutable **`RN-03`**.
6. Ve a **`/handoff`**, cambia el selector arriba a **Dirección / Comité Aprobador**, selecciona *Ruta 27*, pulsa **Emitir Handoff Digital a TRAXI** (`TRAXI-HO-...`) y genera el PDF con **Exportar / Imprimir Ficha PDF**.

---

## Roles del Sistema (RBAC — 5 Perfiles)

En modo demo (`ENABLE_DEMO_RBAC=true`), cambia de perfil al instante desde la barra superior del Frontend o enviando `X-Demo-Role: <rol>` a la API:

| Rol (`X-Demo-Role`) | Usuario Demo Semilla | UUID | Permisos Principales |
|---|---|---|---|
| `planeador_rutas` | Sofia Mendoza (`planeador@traxion.demo`) | `...1101` | Alta de rutas, catálogo de aliados, ranking, evaluación inicial Triángulo. *(Por defecto sin cabecera).* |
| `responsable_seguridad` | Carlos Herrera (`seguridad@traxion.demo`) | `...1102` | Checklist de seguridad/pernocta (`PUT /security-checklist`), alertas `Alto` y vetos `RN-01`. |
| `gestor_flota` | Alejandro Vega (`flota@traxion.demo`) | `...1103` | Telemetría OBD-II (manual y CSV/JSON), `FleetPredict` y asignación/bloqueo `RN-02`. |
| `enlace_institucional` | Mariana Torres (`enlace@traxion.demo`) | `...1104` | Convenios `INEA`/`INAEBA`, permisos municipales y aliados locales (`PUT /institutional`). |
| `direccion_comite` | Roberto Salinas (`direccion@traxion.demo`) | `...1105` | Dictamen colegiado (`POST /dictamen`), vigencia `RN-04`, autorización Handoff TRAXI (`POST /handoff`) y acceso total. |

> Cualquier llamada con rol no autorizado devuelve **`HTTP 403 Forbidden`**.

---

## Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)

1. **`RN-01` (Veto Preventivo del Triángulo)**: aunque el promedio supere `75/100`, la ruta pasa a `Rojo` (`tiene_veto_activo = true`) si falta patio seguro en alerta `Alto`, falta convenio `Firmado` (educativa) o permiso municipal `Aprobado`, o no hay `Base TRAXION`/`Taller Mecanico` en cobertura.
2. **`RN-02` (Restricción Mecánica > 50 km)**: bloquea (`HTTP 422`) asignar unidades con riesgo `Alto` o `Critico` a rutas cuyo soporte mecánico más cercano supere `50.0 km`.
3. **`RN-03` (Auditoría Obligatoria Inmutable)**: todo dictamen exige `justificacion_detalle` no vacía, usuario `direccion_comite` y registro solo-`INSERT` en `bitacora_decision` con `snapshot_puntajes` (trigger `trg_bitacora_inmutable` bloquea `UPDATE`/`DELETE`).
4. **`RN-04` (Vigencia de 90 Días)**: degrada rutas `Aprobada` o `En Evaluacion` con `> 90` días sin despliegue físico a `Requiere Revalidacion`.
5. **`RN-05` (Recálculo Dinámico)**: alerta estatal `Alto` o DTC OBD-II crítico sobre unidad asignada recalcula automáticamente viabilidad/compatibilidad y emite `alertas_tecnicas`.
6. **`RN-06` (Candado Handoff TRAXI)**: bloquea (`HTTP 409`) el envío a TRAXI hasta cumplir simultáneamente: Triángulo `Verde` sin vetos, dictamen `Aprobada` vigente (`< 90` días) y unidad validada bajo `RN-02`.

---

## Modelo de Datos (PostgreSQL + PostGIS + Storage)

Migraciones en [supabase/migrations/](file:///c:/Users/jose.olan/Documents/Traxion/supabase/migrations/0001_extensions_and_types.sql):
- **Tablas (9 de dominio + `perfil_usuario`)**: `ruta_candidata`, `evaluacion_triangulo`, `checklist_seguridad_resguardo`, `convenio_institucional`, `aliado_soporte`, `unidad_flota`, `telemetria_obd`, `prediccion_fleetpredict`, `bitacora_decision` y `perfil_usuario`.
- **Índices `GIST`**: `idx_ruta_candidata_geometria_gist` y `idx_aliado_soporte_ubicacion_gist` (`GEOGRAPHY(POINT, 4326)`).
- **Funciones PostGIS**: `fn_aliados_mas_cercanos`, `fn_soporte_mecanico_en_cobertura`, `fn_distancia_soporte_mecanico_km`, `fn_aplicar_vigencia_90_dias` y vista `vw_resumen_rutas_viabilidad` (`WITH (security_invoker = true)`).
- **Storage**: bucket privado `evidencias-traxi` (`10 MiB`, `pdf/jpeg/png/webp`).

---

## Datos Semilla y Escenarios de Demo (México)

Precargados en [supabase/seed.sql](file:///c:/Users/jose.olan/Documents/Traxion/supabase/seed.sql) y [seed_data.py](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/db/seed_data.py):

| Ruta Candidata | UUID | Ubicación | Regla que Demuestra |
|---|---|---|---|
| **Ruta 27 - Comunidad Rural Guanajuato** | `66666666-6666-4666-8666-666666666601` | Irapuato, Gto (~12.6 km) | **Verde / Aprobada** + `AM-101` (`Bajo`) → **Lista para Handoff `RN-06`**. |
| **Ruta Sierra Alta** | `66666666-6666-4666-8666-666666666602` | Guanajuato, Gto (~20.3 km) | Score > 75 sin patio en alerta `Alto` → **`RN-01` Veto Automático**. |
| **Ruta Costa Remota** | `66666666-6666-4666-8666-666666666603` | Alvarado, Ver (**~72 km**) | Distancia > 50 km → **`RN-02` Bloqueo `422`** para `AM-103`/`AM-104`. |
| **Ruta Valle Central** | `66666666-6666-4666-8666-666666666604` | Tepotzotlán, EdoMex (~6.4 km) | **Condicionada / Amarillo** por permiso municipal `En Tramite`. |
| **Ruta Norte Histórica** | `66666666-6666-4666-8666-666666666605` | Tlajomulco, Jal (~15.8 km) | Dictamen de **96 días** sin despliegue → **`RN-04` Caducidad**. |

---

## Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)

- Entrenamiento: [train_model.py](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/ml/train_model.py) (`1,800` registros sintéticos, `seed=42`, 16 features + códigos [obd2_sae_j2012_catalog.json](file:///c:/Users/jose.olan/Documents/Traxion/packages/contracts/obd2_sae_j2012_catalog.json)).
- Métricas verificadas ([model_metadata.json](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/ml/artifacts/model_metadata.json)): **ROC-AUC `0.8744`**, **F1-Score `0.8652`**, latencia inferencia + `TreeExplainer` **`< 70 ms`**.

---

## Referencia de Endpoints REST (`/api/v1`)

| Módulo | Método y Ruta | Roles Permitidos | Descripción |
|---|---|---|---|
| **Sistema** | `GET /` · `GET /health` | Público | Metadatos de API y estado de salud. |
| **RBAC** | `GET /api/v1/auth/demo-users` · `GET /api/v1/auth/me` | Público / Auth | Perfiles demo y rol activo. |
| **Mód. 1** | `GET /api/v1/routes` · `POST /api/v1/routes` | Auth / `planeador_rutas`, `direccion_comite` | Lista o crea rutas candidatas. |
| **Mód. 1** | `GET /api/v1/routes/ranking` | Autenticado | Ranking impacto social vs. viabilidad. |
| **Mód. 1** | `GET /api/v1/routes/{id}` · `GET /api/v1/routes/{id}/nearest-allies` | Autenticado | Expediente + GeoJSON + top-3 aliados cercanos. |
| **Mód. 1** | `GET /api/v1/allies` · `POST /api/v1/allies` | Lectura / `planeador_rutas`, `gestor_flota`, `direccion_comite` | Catálogo georreferenciado de aliados. |
| **Mód. 2** | `PUT /api/v1/routes/{id}/security-checklist` | `responsable_seguridad`, `direccion_comite` | Checklist seguridad + recálculo `RN-05`. |
| **Mód. 2** | `PUT /api/v1/routes/{id}/institutional` | `enlace_institucional`, `direccion_comite` | Convenio INEA/INAEBA y permiso municipal. |
| **Mód. 2** | `POST /api/v1/routes/{id}/evaluate-triangle` | Evaluadores / Comité | Evalúa Triángulo ponderado y vetos `RN-01`. |
| **Mód. 3** | `GET /api/v1/fleet/units` · `GET /api/v1/fleet/dtc-catalog` | Autenticado | Flota, telemetría y catálogo SAE J2012. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/telemetry` · `.../upload` | `gestor_flota`, `direccion_comite` | Ingesta manual o archivo CSV/JSON + `RN-05`. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/predict` | `gestor_flota`, `direccion_comite` | Inferencia `XGBoost + SHAP` bajo demanda. |
| **Mód. 3** | `POST /api/v1/fleet/compatibility/check` · `POST .../assign-unit` | Auth / `gestor_flota`, `direccion_comite` | Valida o asigna unidad (`422` si viola `RN-02`). |
| **Mód. 4** | `GET /api/v1/routes/compare?ids=...` | Autenticado | Comparador multicriterio (1 a 4 rutas). |
| **Mód. 4** | `POST /api/v1/routes/enforce-expiry` | `direccion_comite`, `planeador_rutas` | Degrada rutas >90 días (`RN-04`). |
| **Mód. 4** | `POST /api/v1/routes/{id}/dictamen` · `GET .../audit-log` | `direccion_comite` / Auth | Dictamen `RN-03` y bitácora inmutable. |
| **Mód. 5** | `GET /api/v1/routes/{id}/handoff/status` · `POST .../handoff` | Auth / `direccion_comite` | Candado `RN-06` y emisión a TRAXI (`409` si bloqueado). |
| **Mód. 5** | `POST /api/v1/traxi-mock/handoff` | Público / Interno | Receptor simulado Traxi Business & Audit. |
| **Mód. 5** | `GET /api/v1/dashboard/kpis` | Autenticado | KPIs ejecutivos reactivos. |

---

## Pruebas Automatizadas (`pytest`, `tsc`, `next build`)

```powershell
# Backend (13 pruebas de RN-01..RN-06, XGBoost+SHAP, CSV, RBAC, OSRM fallback)
Push-Location apps/api
.\.venv\Scripts\python.exe -m pytest -v
Pop-Location

# Frontend (verificación estricta TypeScript + build aislado sin tocar .next de dev)
Push-Location apps/web
npx tsc --noEmit
$env:NEXT_DIST_DIR = ".next-build"; npm run build; Remove-Item Env:NEXT_DIST_DIR -ErrorAction SilentlyContinue
Pop-Location
```

---

## Solución de Problemas Frecuentes (Troubleshooting)

- **Error `Cannot find module './611.js'`, `routes-manifest.json` o `SegmentViewNode` en Next.js**:
  Ocurre si la caché `.next` quedó inconsistente tras un build o cambio de ramas. Detén Next.js (`Ctrl + C`) y arranca con **`npm run dev:clean`** dentro de `apps/web`.
- **Error `OperationalError: failed to resolve host 'db.<ref>.supabase.co'` al conectar Supabase**:
  El host `db.*.supabase.co` solo usa IPv6. En **Supabase → Connect → Direct**, cambia el método a **`Session pooler`** (`aws-0-<region>.pooler.supabase.com:5432`) y actualiza `DATABASE_URL` en `.env.local`.
- **El mapa muestra fondo vacío o pide API key**:
  Asegúrate de reiniciar `npm run dev:clean` tras actualizar el código; el mapa usa **Esri World Street Map + OpenStreetMap fallback + Satélite Esri** sin requerir API key (y soporta Mapbox si agregas `NEXT_PUBLIC_MAPBOX_TOKEN=pk....`).
- **Python 3.14 en Windows falla al compilar `shap` / `xgboost`**:
  Usa `uv venv --python 3.11 apps/api/.venv` para trabajar con Python 3.11 precompilado.
- **PowerShell 5.1 da error con `&&`**:
  Usa `;` entre comandos o ejecuta cada línea por separado.

---

## Estado del Roadmap por Fases

- [x] **Fase 1**: Monorepo, contratos GeoJSON/OpenAPI/OBD-II, `docker-compose.yml`, migraciones SQL (`0001`–`0004`) y datos semilla en vivo en Supabase.
- [x] **Fase 2**: Backend FastAPI (27 rutas con `GET /`), RBAC 5 roles, Triángulo No Negociable, PostGIS + OSRM fallback, `train_model.py` (XGBoost + SHAP), Handoff TRAXI + Mock y suite `pytest` (`13 passed`).
- [x] **Fase 3**: Frontend Next.js — Layout corporativo, selector RBAC, Dashboard Ejecutivo y Módulo 1 (Mapa Leaflet Esri/OSM + radios + 3 aliados más cercanos + ranking).
- [x] **Fase 4**: Frontend Módulos 2 y 3 — Triángulo interactivo (radar Recharts, offline-first IndexedDB) y consola `FleetPredict` (CSV/JSON + gráfica SHAP + validador `RN-02`).
- [x] **Fase 5**: Frontend Módulos 4 y 5 — Comparador de hasta 4 rutas, dictaminación colegiada `RN-03` + bitácora inmutable, envío Handoff TRAXI `RN-06` y Ficha Técnica PDF imprimible.
