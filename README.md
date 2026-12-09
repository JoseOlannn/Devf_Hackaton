# TRAXI Pre-Route + FleetPredict

**Plataforma analítica de viabilidad pre-despliegue geoespacial y mantenimiento predictivo vehicular explicable (XGBoost + SHAP)** que opera como capa previa certificada antes del ecosistema **TRAXI** (*Traxi Business* y *Traxi Audit*) de **Grupo TRAXION** y **Fundación TRAXION** (incluyendo el programa *En Ruta por la Educación* con aulas móviles y rutas corporativas).

---

## Tabla de Contenidos
1. [Propósito y Pilares del Sistema](#propósito-y-pilares-del-sistema)
2. [Arquitectura y Estructura del Monorepo](#arquitectura-y-estructura-del-monorepo)
3. [Cómo Arrancar SIN Docker (4 Alternativas)](#cómo-arrancar-sin-docker-4-alternativas)
4. [Alternativa 5: Arranque con Docker Compose (Opcional)](#alternativa-5-arranque-con-docker-compose-opcional)
5. [Variables de Entorno](#variables-de-entorno)
6. [Roles del Sistema (RBAC — 5 Perfiles)](#roles-del-sistema-rbac--5-perfiles)
7. [Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)](#las-6-reglas-de-negocio-inquebrantables-rn-01-a-rn-06)
8. [Modelo de Datos (PostgreSQL + PostGIS + Storage)](#modelo-de-datos-postgresql--postgis--storage)
9. [Datos Semilla y Escenarios de Demo (México)](#datos-semilla-y-escenarios-de-demo-méxico)
10. [Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)](#pipeline-machine-learning-fleetpredict-xgboost--shap)
11. [Referencia de Endpoints REST (`/api/v1`)](#referencia-de-endpoints-rest-apiv1)
12. [Guía de Pruebas Rápidas en Vivo (`curl` / PowerShell)](#guía-de-pruebas-rápidas-en-vivo-curl--powershell)
13. [Suite de Pruebas Automatizadas (`pytest`)](#suite-de-pruebas-automatizadas-pytest)
14. [Solución de Problemas Frecuentes (Troubleshooting)](#solución-de-problemas-frecuentes-troubleshooting)
15. [Estado del Roadmap por Fases](#estado-del-roadmap-por-fases)

---

## Propósito y Pilares del Sistema

Reemplazar evaluaciones manuales y fragmentadas por un sistema auditable que:
1. **Evalúa el "Triángulo No Negociable"** (Seguridad/Resguardo, Soporte Técnico/Conectividad/Energía y Acreditación Institucional INEA/INAEBA + Municipio) con scoring ponderado configurable, análisis espacial PostGIS y vetos automáticos (`RN-01`).
2. **Predice fallas mecánicas con IA explicable (`FleetPredict`)** mediante `XGBoost` + valores `SHAP` y taxonomía automotriz **OBD-II SAE J2012** sobre un horizonte de 30–90 días, bloqueando asignaciones riesgosas lejos de talleres (`RN-02`).
3. **Certifica y emite el Handoff Digital (JSON / OpenAPI / GeoJSON)** hacia **Traxi Business** y **Traxi Audit** únicamente cuando la ruta, la vigencia (< 90 días) y la unidad asignada cumplen simultáneamente los candados de seguridad (`RN-03`, `RN-04`, `RN-06`).

---

## Arquitectura y Estructura del Monorepo

```mermaid
flowchart LR
    subgraph Client["Frontend (apps/web · Fases 3–5)"]
        UI["Dashboard · Mapa Leaflet/Mapbox · Radar · SHAP · Comparador"]
    end

    subgraph API["Backend & ML (apps/api · FastAPI Python 3.11)"]
        TRI["Motor Triángulo No Negociable (RN-01, RN-04, RN-05)"]
        GEO["Geoespacial (PostGIS + OSRM / Fallback 1.22x)"]
        ML["FleetPredict (XGBoost + SHAP · RN-02)"]
        HAND["Gobernanza & Handoff OpenAPI + Mock (RN-03, RN-06)"]
    end

    subgraph Data["Persistencia Dual"]
        PG[("Supabase / PostgreSQL + PostGIS 9 Tablas + GIST + RLS")]
        MEM[("InMemoryRepository (Demo instantánea sin Docker ni BD)")]
    end

    UI --> TRI & GEO & ML & HAND
    TRI & GEO & ML & HAND --> PG
    TRI & GEO & ML & HAND -. "API_STORAGE_MODE=memory" .-> MEM
```

```text
Traxion/
├── apps/
│   ├── api/                                  # Backend FastAPI + FleetPredict (Fase 2 ✅)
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
│   │   │   └── main.py                       # App FastAPI + OpenAPI 3.1 + /health
│   │   ├── tests/
│   │   │   ├── conftest.py
│   │   │   └── test_business_rules.py        # 13 pruebas (RN-01..RN-06, ML, RBAC, OSRM)
│   │   ├── Dockerfile
│   │   ├── pyproject.toml
│   │   ├── README.md
│   │   └── requirements.txt
│   └── web/                                  # Scaffold Next.js (Fases 3–5)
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

## Cómo Arrancar SIN Docker (4 Alternativas)

El proyecto está diseñado para ejecutarse **100% sin Docker**. Elige la alternativa que mejor se adapte a tu equipo:

### Alternativa 1 (Recomendada sin Docker) — Demo Instantánea Local en Memoria con `uv`
Ideal para pruebas rápidas, desarrollo de endpoints o demos en hackatón **sin instalar PostgreSQL ni configurar Supabase**. El repositorio `InMemoryRepository` precarga exactamente los mismos datos semilla de México (5 rutas, 8 aliados, 6 unidades, bitácora) y ejecuta toda la lógica matemática, geoespacial (`Haversine` + OSRM fallback) y ML (`XGBoost + SHAP`).

#### En Windows (PowerShell 5.1+)
```powershell
# 1. Crear entorno virtual aislado con Python 3.11 (descarga 3.11 automáticamente si no está)
uv venv --python 3.11 apps/api/.venv

# 2. Instalar dependencias (FastAPI, XGBoost, SHAP, scikit-learn, psycopg, pytest)
uv pip install --python apps/api/.venv/Scripts/python.exe -r apps/api/requirements.txt

# 3. Entrenar el modelo FleetPredict (genera apps/api/app/ml/artifacts/fleetpredict_model.joblib)
Push-Location apps/api
.\.venv\Scripts\python.exe -m app.ml.train_model

# 4. Arrancar en modo memoria puro (sin base de datos externa)
$env:API_STORAGE_MODE = "memory"
$env:ENABLE_DEMO_RBAC = "true"
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```

#### En macOS / Linux (Bash / Zsh)
```bash
uv venv --python 3.11 apps/api/.venv
uv pip install --python apps/api/.venv/bin/python -r apps/api/requirements.txt

cd apps/api
.venv/bin/python -m app.ml.train_model
API_STORAGE_MODE=memory ENABLE_DEMO_RBAC=true .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

> Abre **`http://localhost:8000/docs`** para probar los 26 endpoints interactivamente o **`http://localhost:8000/health`** para confirmar estado `ok`.

---

### Alternativa 2 (Sin Docker) — Backend Local Conectado a **Supabase Cloud** (PostgreSQL + PostGIS Real)
Ideal para persistencia real en la nube y uso de las funciones nativas PostGIS (`ST_Distance`, `ST_DWithin`, índices `GIST`, trigger inmutable `RN-03` y RLS).

1. Crea tu archivo `.env` o `.env.local` en la raíz del proyecto copiando la plantilla:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. En `.env.local`, coloca la cadena de conexión de tu proyecto Supabase (Session Pooler o Direct Connection, **sin subir el archivo a Git**):
   ```dotenv
   DATABASE_URL=postgresql://postgres.<tu-ref>:<tu-password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   API_STORAGE_MODE=postgres
   NEXT_PUBLIC_SUPABASE_URL=https://<tu-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<tu-anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<tu-service-role-key>
   ENABLE_DEMO_RBAC=true
   ```
   *(Si tu proyecto aún está vacío, aplica en el SQL Editor de Supabase o vía CLI los archivos `supabase/migrations/0001` a `0004` y `supabase/seed.sql` en orden numérico).*
3. Levanta la API conectada a Supabase:
   ```powershell
   Push-Location apps/api
   .\.venv\Scripts\python.exe -m app.ml.train_model
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```
   *(Con `API_STORAGE_MODE=auto`, si `DATABASE_URL` responde usará `PostgresRepository`; si falla la red, hará fallback automático a `InMemoryRepository` sin detener la demo).*

---

### Alternativa 3 (Sin Docker y sin `uv`) — Python `venv` + `pip` Tradicional
Si no tienes `uv` instalado y cuentas con **Python 3.11 o 3.12** en tu sistema:

#### En Windows (PowerShell)
```powershell
# Verificar versión disponible (recomendado 3.11 o 3.12 para wheels precompilados de xgboost/shap)
py -3.11 -m venv apps/api/.venv
apps\api\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip
pip install -r apps/api/requirements.txt

Push-Location apps/api
python -m app.ml.train_model
$env:API_STORAGE_MODE = "memory"
uvicorn app.main:app --reload --port 8000
```

#### En macOS / Linux
```bash
python3.11 -m venv apps/api/.venv
source apps/api/.venv/bin/activate
pip install --upgrade pip && pip install -r apps/api/requirements.txt

cd apps/api
python -m app.ml.train_model
API_STORAGE_MODE=memory uvicorn app.main:app --reload --port 8000
```

---

### Alternativa 4 (Sin Docker) — PostgreSQL + PostGIS Instalado Nativamente en el Equipo
Si instalaste PostgreSQL 15/16/17 + extensión PostGIS localmente (por ejemplo con el instalador oficial EDB o Homebrew):

```powershell
# 1. Crear base de datos (ejemplo con psql)
psql -U postgres -c "CREATE USER traxi_admin WITH PASSWORD 'traxi_dev_password_change_me';"
psql -U postgres -c "CREATE DATABASE traxi_preroute OWNER traxi_admin;"

# 2. Aplicar migraciones y datos semilla en orden estricto
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0001_extensions_and_types.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0002_core_tables.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0003_postgis_functions.sql
psql -U traxi_admin -d traxi_preroute -f supabase/migrations/0004_rls_and_storage.sql
psql -U traxi_admin -d traxi_preroute -f supabase/seed.sql

# 3. Configurar DATABASE_URL en .env.local y arrancar FastAPI
Push-Location apps/api
$env:DATABASE_URL = "postgresql://traxi_admin:traxi_dev_password_change_me@localhost:5432/traxi_preroute"
$env:API_STORAGE_MODE = "postgres"
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

---

## Alternativa 5: Arranque con Docker Compose (Opcional)

Si deseas levantar PostgreSQL 16 + PostGIS 3.4 localmente en contenedor (requiere **Docker Desktop** activo):

```powershell
Copy-Item .env.example .env
docker compose config -q
docker compose up -d db
docker compose ps
```

Las migraciones `0001`–`0004` y `supabase/seed.sql` se montan automáticamente en `/docker-entrypoint-initdb.d/` la primera vez que se crea el volumen `traxi_pgdata`.

Para levantar también el contenedor de la API (perfil `app`):
```powershell
docker compose --profile app up -d --build db api
```

---

## Variables de Entorno

Consulta [.env.example](file:///c:/Users/jose.olan/Documents/Traxion/.env.example) para la plantilla completa:

| Variable | Uso | Valor por Defecto / Ejemplo |
|---|---|---|
| `API_STORAGE_MODE` | Fuerza `postgres`, `memory` o detección automática `auto` | `auto` (`memory` para demo sin BD) |
| `DATABASE_URL` | Cadena de conexión PostgreSQL/Supabase | `postgresql://user:pass@host:5432/db` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL pública del proyecto Supabase | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave anónima/publicable de Supabase | `<anon-key>` |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave administrativa (solo servidor/backend) | `<service-role-key>` |
| `SUPABASE_JWT_SECRET` | Secreto HS256 para validar tokens Bearer JWT | `<jwt-secret>` |
| `OSRM_BASE_URL` | Servidor de ruteo vial (vacío fuerza fallback local) | `https://router.project-osrm.org` |
| `OSRM_TIMEOUT_SECONDS` | Tiempo máximo de espera antes de fallback | `4` |
| `ROAD_DISTANCE_FALLBACK_FACTOR` | Factor multiplicador geodésico si OSRM no responde | `1.22` |
| `ENABLE_DEMO_RBAC` | Habilita cambio rápido de rol vía header `X-Demo-Role` | `true` |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Token opcional Mapbox (vacío usa Leaflet + OSM/Carto) | `""` |

---

## Roles del Sistema (RBAC — 5 Perfiles)

En modo demo (`ENABLE_DEMO_RBAC=true`), puedes cambiar de perfil enviando la cabecera HTTP `X-Demo-Role: <rol>` (o un JWT Bearer con `app_metadata.rol` en Supabase Auth):

| Rol (`X-Demo-Role`) | Usuario Demo Semilla | UUID | Permisos Principales |
|---|---|---|---|
| `planeador_rutas` | Sofia Mendoza (`planeador@traxion.demo`) | `...1101` | Alta de rutas, catálogo de aliados, ranking, evaluación inicial Triángulo, consulta general. *(Por defecto si no se envía cabecera).* |
| `responsable_seguridad` | Carlos Herrera (`seguridad@traxion.demo`) | `...1102` | Edición del checklist de seguridad/pernocta (`PUT /security-checklist`), activación de alertas estatales (`Alto`) y vetos `RN-01`. |
| `gestor_flota` | Alejandro Vega (`flota@traxion.demo`) | `...1103` | Ingesta de telemetría OBD-II (manual y CSV/JSON), inferencia `FleetPredict` y asignación/bloqueo Unidad-Ruta (`RN-02`). |
| `enlace_institucional` | Mariana Torres (`enlace@traxion.demo`) | `...1104` | Gestión de convenios `INEA`/`INAEBA`, permisos municipales y aliados locales (`PUT /institutional`). |
| `direccion_comite` | Roberto Salinas (`direccion@traxion.demo`) | `...1105` | Dictamen colegiado (`POST /dictamen`), aplicación de vigencia `RN-04`, autorización y envío del Handoff TRAXI (`POST /handoff`) y acceso total. |

> Cualquier intento de ejecutar un endpoint sin el rol autorizado devuelve **`HTTP 403 Forbidden`**.

---

## Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)

Todas están implementadas en el backend FastAPI (y respaldadas en PostgreSQL) y cubiertas por `pytest`:

1. **`RN-01` (Veto Preventivo del Triángulo No Negociable)**:
   Aunque el promedio ponderado supere **75/100**, la ruta queda marcada automáticamente como **No Viable (`Rojo`, `tiene_veto_activo = true`)** si falla cualquiera de estos 3 bloqueantes:
   - Alerta estatal `Alto` sin patio nocturno perimetralmente seguro (patio + muros + iluminación).
   - Ausencia de convenio educativo `Firmado` (para rutas `educativa`) o permiso municipal distinto de `Aprobado`.
   - Inexistencia de una `Base TRAXION` o `Taller Mecanico` dentro de su `radio_cobertura_km`.
2. **`RN-02` (Restricción Mecánica por Distancia)**:
   Bloquea con **`HTTP 422`** la asignación de cualquier unidad clasificada por `FleetPredict` como **`Alto` o `Critico`** a una localidad cuya distancia al soporte mecánico más cercano supere **50.0 km**.
3. **`RN-03` (Auditoría de Dictaminación Obligatoria)**:
   Todo dictamen requiere `justificacion_detalle` no vacía, usuario `direccion_comite` autenticado y registro inmutable en `bitacora_decision` con `snapshot_puntajes` (protegido en PostgreSQL por trigger `trg_bitacora_inmutable` que rechaza `UPDATE`/`DELETE` con SQLSTATE `42501`).
4. **`RN-04` (Vigencia de 90 Días)**:
   Si una ruta `Aprobada` o `En Evaluacion` supera **90 días naturales** sin `fecha_inicio_despliegue`, se degrada automáticamente a `Requiere Revalidacion` al ejecutar `POST /api/v1/routes/enforce-expiry`, `fn_aplicar_vigencia_90_dias()` o antes de emitir un Handoff.
5. **`RN-05` (Recálculo Automático ante Eventos Dinámicos)**:
   Registrar alerta estatal `Alto` o ingresar códigos OBD-II de alta severidad sobre una unidad preasignada recalcula automáticamente el Triángulo / compatibilidad `RN-02`, degrada rutas `Aprobada` en conflicto a `Condicionada` y emite `alertas_tecnicas`.
6. **`RN-06` (Candado de Integración a TRAXI)**:
   `POST /api/v1/routes/{id_ruta}/handoff` devuelve **`HTTP 409 Conflict`** salvo que se cumplan simultáneamente: (1) Triángulo en `Verde` sin vetos, (2) estatus `Aprobada` vigente (< 90 días), y (3) unidad asignada validada cumpliendo `RN-02`.

---

## Modelo de Datos (PostgreSQL + PostGIS + Storage)

Migraciones en [supabase/migrations/](file:///c:/Users/jose.olan/Documents/Traxion/supabase/migrations/0001_extensions_and_types.sql):
- **Tablas (9 de dominio + `perfil_usuario`)**: `ruta_candidata`, `evaluacion_triangulo`, `checklist_seguridad_resguardo`, `convenio_institucional`, `aliado_soporte`, `unidad_flota`, `telemetria_obd`, `prediccion_fleetpredict`, `bitacora_decision` (inmutable) y `perfil_usuario`.
- **Índices espaciales `GIST`**: `idx_ruta_candidata_geometria_gist` y `idx_aliado_soporte_ubicacion_gist` sobre `GEOGRAPHY(POINT, 4326)`.
- **Funciones PostGIS**:
  - `fn_aliados_mas_cercanos(id_ruta, limite, solo_mecanicos)` (ordenamiento KNN `<->` y `ST_Distance`).
  - `fn_soporte_mecanico_en_cobertura(id_ruta)` (`ST_DWithin`).
  - `fn_distancia_soporte_mecanico_km(id_ruta)`.
  - `fn_aplicar_vigencia_90_dias(usuario_sistema)` (**RN-04**).
  - Vista `vw_resumen_rutas_viabilidad` con `WITH (security_invoker = true)`.
- **Storage**: bucket privado `evidencias-traxi` (límite 10 MiB, formatos `pdf`, `jpeg`, `png`, `webp`).

---

## Datos Semilla y Escenarios de Demo (México)

Precargados tanto en [supabase/seed.sql](file:///c:/Users/jose.olan/Documents/Traxion/supabase/seed.sql) como en [seed_data.py](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/db/seed_data.py):

| Ruta Candidata | UUID | Ubicación | Escenario que Demuestra |
|---|---|---|---|
| **Ruta 27 - Comunidad Rural Guanajuato** | `66666666-6666-4666-8666-666666666601` | Irapuato, Gto (~12.6 km de Silao) | **Verde / Aprobada** (<90d), unidad `AM-101` (`Bajo`) → **Lista para Handoff TRAXI (`RN-06`)**. |
| **Ruta Sierra Alta** | `66666666-6666-4666-8666-666666666602` | Guanajuato, Gto (~20.3 km de Silao) | Puntaje aritmético > 75 pero alerta `Alto` sin patio nocturno → **`RN-01` Veto Automático (Rojo)**. |
| **Ruta Costa Remota** | `66666666-6666-4666-8666-666666666603` | Alvarado, Ver (**~72 km** de Veracruz) | Distancia > 50 km → **`RN-02` Bloqueo `422` para `AM-103`/`AM-104`** (sí permite `AM-101`). |
| **Ruta Valle Central** | `66666666-6666-4666-8666-666666666604` | Tepotzotlán, EdoMex (~6.4 km) | **Condicionada / Amarillo** por permiso municipal `En Tramite` (Handoff bloqueado `409`). |
| **Ruta Norte Histórica** | `66666666-6666-4666-8666-666666666605` | Tlajomulco, Jal (~15.8 km) | Dictamen con **96 días** sin despliegue → **`RN-04` Degradación a `Requiere Revalidacion`**. |

Además incluye **8 bases y aliados TRAXION** (Silao, León, Cuautitlán, El Salto Guadalajara, Veracruz, Villahermosa, Conectividad Satelital Bajío, Energía Solar Centro) y **6 unidades de flota**:
- `AM-101` (`3333...01`, `Bajo` 0.118) · `AM-102` (`3333...02`, `Medio` 0.442, `P0420`) · `AM-103` (`3333...03`, `Alto` 0.764, `P0217`/`P0562`) · `AM-104` (`3333...04`, `Critico` 0.915, `P0217`/`C0035`/`P0300`) · `AB-201` (`3333...05`, `Bajo` 0.084) · `AB-202` (`3333...06`, `Alto` 0.728, `C0035`/`P0300`).

---

## Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)

- Script: [train_model.py](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/ml/train_model.py) (`python -m app.ml.train_model`).
- **Dataset**: `1,800` registros sintéticos (`seed=42`) con correlaciones físicas entre antigüedad, kilometraje, horas de operación, temperatura de motor (`°C`), rendimiento (`km/L`), días desde mantenimiento, fallas previas 12m y códigos **OBD-II SAE J2012** ([obd2_sae_j2012_catalog.json](file:///c:/Users/jose.olan/Documents/Traxion/packages/contracts/obd2_sae_j2012_catalog.json)).
- **Métricas verificadas en split 80/20** ([model_metadata.json](file:///c:/Users/jose.olan/Documents/Traxion/apps/api/app/ml/artifacts/model_metadata.json)):
  - **ROC-AUC**: `0.8744`
  - **F1-Score**: `0.8652`
  - **Latencia de inferencia + SHAP (`TreeExplainer`)**: `< 70 ms` (objetivo SLA `< 3s`).
- **Salida explicable**: probabilidad (0–1), nivel de riesgo (`Bajo`, `Medio`, `Alto`, `Critico`), riesgo por subsistema (`frenos`, `inyeccion`, `generador_electrico`, `enfriamiento`), top 6 factores `SHAP` y órdenes de mantenimiento preventivo ordenadas por severidad.

---

## Referencia de Endpoints REST (`/api/v1`)

| Módulo | Método y Ruta | Roles Permitidos | Descripción |
|---|---|---|---|
| **Sistema** | `GET /health` | Público | Estado de la API. |
| **RBAC** | `GET /api/v1/auth/demo-users` | Público | Lista los 5 perfiles demo RBAC. |
| **RBAC** | `GET /api/v1/auth/me` | Autenticado | Identidad y rol activo. |
| **Mód. 1** | `GET /api/v1/routes` | Autenticado | Lista rutas con resumen, semáforo y distancia. |
| **Mód. 1** | `POST /api/v1/routes` | `planeador_rutas`, `direccion_comite` | Crea nueva ruta candidata. |
| **Mód. 1** | `GET /api/v1/routes/ranking` | Autenticado | Ranking beneficio social/rezago vs viabilidad. |
| **Mód. 1** | `GET /api/v1/routes/{id}` | Autenticado | Expediente completo + GeoJSON + 3 aliados cercanos. |
| **Mód. 1** | `GET /api/v1/routes/{id}/nearest-allies` | Autenticado | Top-N aliados más cercanos (PostGIS/OSRM/fallback). |
| **Mód. 1** | `GET /api/v1/allies` · `POST /api/v1/allies` | Lectura / `planeador_rutas`, `gestor_flota`, `direccion_comite` | Catálogo georreferenciado de bases y aliados. |
| **Mód. 2** | `PUT /api/v1/routes/{id}/security-checklist` | `responsable_seguridad`, `direccion_comite` | Guarda checklist seguridad y recalcula (`RN-05`). |
| **Mód. 2** | `PUT /api/v1/routes/{id}/institutional` | `enlace_institucional`, `direccion_comite` | Guarda convenio INEA/INAEBA y permiso (`RN-05`). |
| **Mód. 2** | `POST /api/v1/routes/{id}/evaluate-triangle` | Evaluadores / Comité | Evalúa Triángulo ponderado y vetos `RN-01`. |
| **Mód. 3** | `GET /api/v1/fleet/units` · `GET /api/v1/fleet/dtc-catalog` | Autenticado | Unidades, telemetría y catálogo SAE J2012. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/telemetry` | `gestor_flota`, `direccion_comite` | Ingesta manual JSON + predicción + alertas `RN-05`. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/telemetry/upload` | `gestor_flota`, `direccion_comite` | Carga de archivo CSV o JSON de telemetría OBD-II. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/predict` | `gestor_flota`, `direccion_comite` | Inferencia `XGBoost + SHAP` bajo demanda. |
| **Mód. 3** | `POST /api/v1/fleet/compatibility/check` | Autenticado | Simula compatibilidad Unidad-Ruta (`RN-02`). |
| **Mód. 3** | `POST /api/v1/fleet/routes/{id}/assign-unit` | `gestor_flota`, `direccion_comite` | Asigna unidad o bloquea `422` si viola `RN-02`. |
| **Mód. 4** | `GET /api/v1/routes/compare?ids=...` | Autenticado | Comparador multicriterio (1 a 4 rutas). |
| **Mód. 4** | `POST /api/v1/routes/enforce-expiry` | `direccion_comite`, `planeador_rutas` | Ejecuta caducidad >90 días (`RN-04`). |
| **Mód. 4** | `POST /api/v1/routes/{id}/dictamen` | `direccion_comite` | Dictamen colegiado + bitácora inmutable (`RN-03`). |
| **Mód. 4** | `GET /api/v1/routes/{id}/audit-log` | Autenticado | Línea de tiempo inmutable de decisiones. |
| **Mód. 5** | `GET /api/v1/routes/{id}/handoff/status` | Autenticado | Verifica candados `RN-06` y vista previa JSON. |
| **Mód. 5** | `POST /api/v1/routes/{id}/handoff` | `direccion_comite` | Emite Handoff a TRAXI (`409` si bloqueado). |
| **Mód. 5** | `POST /api/v1/traxi-mock/handoff` | Público / Interno | Receptor mock Traxi Business & Audit (folio). |
| **Mód. 5** | `GET /api/v1/dashboard/kpis` | Autenticado | KPIs ejecutivos reactivos. |

---

## Guía de Pruebas Rápidas en Vivo (`curl` / PowerShell)

Con la API corriendo en `http://localhost:8000`:

### 1. Probar `RN-02` (Bloqueo mecánico `422` en *Ruta Costa Remota* > 50 km)
```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8000/api/v1/fleet/compatibility/check" `
  -Headers @{ "X-Demo-Role" = "gestor_flota" } `
  -ContentType "application/json" `
  -Body '{"id_ruta":"66666666-6666-4666-8666-666666666603","id_unidad":"33333333-3333-4333-8333-333333333303"}'
```
*(Retorna `compatible: false`, `regla_violada: "RN-02"` y distancia > 50 km).*

### 2. Probar `FleetPredict` (`XGBoost + SHAP`) en unidad crítica `AM-104`
```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8000/api/v1/fleet/units/33333333-3333-4333-8333-333333333304/predict" `
  -Headers @{ "X-Demo-Role" = "gestor_flota" }
```

### 3. Probar `RN-06` (Handoff TRAXI exitoso en *Ruta 27*)
```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8000/api/v1/routes/66666666-6666-4666-8666-666666666601/handoff" `
  -Headers @{ "X-Demo-Role" = "direccion_comite" }
```

---

## Suite de Pruebas Automatizadas (`pytest`)

Ejecuta las **13 pruebas** de las 6 reglas de negocio, XGBoost+SHAP, carga CSV, comparador, RBAC y resiliencia OSRM (sin necesitar Docker ni red):

```powershell
Push-Location apps/api
.\.venv\Scripts\python.exe -m pytest -v
Pop-Location
```

Resultado esperado: `13 passed`.

---

## Solución de Problemas Frecuentes (Troubleshooting)

- **Tengo Python 3.14 instalado en Windows y fallan compilaciones de `shap` / `xgboost`**:
  Usa `uv venv --python 3.11 apps/api/.venv` (descarga automáticamente CPython 3.11.x con wheels precompilados sin requerir compilador C++).
- **PowerShell 5.1 da error con `&&`**:
  PowerShell 5.1 usa `;` en lugar de `&&` para encadenar comandos (o ejecuta cada línea por separado).
- **No tengo acceso a internet durante la demo y falla OSRM**:
  `geospatial.py` captura cualquier error o timeout de OSRM y calcula automáticamente la distancia vial estimada con el factor `ROAD_DISTANCE_FALLBACK_FACTOR=1.22` (puedes forzarlo al instante dejando `OSRM_BASE_URL=` vacío).
- **No tengo Docker Desktop instalado o está apagado**:
  Usa la **Alternativa 1** (`API_STORAGE_MODE=memory`) para demo local inmediata o la **Alternativa 2** conectando directo a **Supabase Cloud**.

---

## Frontend Web (`apps/web` — Next.js sin Docker)

En una segunda terminal (mientras FastAPI corre en `:8000`):

```powershell
Push-Location apps/web
npm install
npm run dev:clean
```

Abre **`http://localhost:3000`** para acceder a los 5 módulos completos y al selector rápido de los 5 roles RBAC.

---

## Estado del Roadmap por Fases

- [x] **Fase 1**: Monorepo, contratos GeoJSON/OpenAPI/OBD-II, `docker-compose.yml`, migraciones SQL (`0001`–`0004`) y datos semilla en vivo en Supabase.
- [x] **Fase 2**: Backend FastAPI (27 rutas con `GET /`), RBAC 5 roles, Triángulo No Negociable, PostGIS + OSRM fallback, `train_model.py` (XGBoost + SHAP), Handoff TRAXI + Mock y suite `pytest` (`13 passed`).
- [x] **Fase 3**: Frontend Next.js — Layout corporativo, selector RBAC, Dashboard Ejecutivo y Módulo 1 (Mapa Leaflet Esri/OSM + radios + 3 aliados más cercanos + ranking).
- [x] **Fase 4**: Frontend Módulos 2 y 3 — Triángulo interactivo (radar Recharts, offline-first IndexedDB) y consola `FleetPredict` (CSV/JSON + gráfica SHAP + validador `RN-02`).
- [x] **Fase 5**: Frontend Módulos 4 y 5 — Comparador de hasta 4 rutas, dictaminación colegiada `RN-03` + bitácora inmutable, envío Handoff TRAXI `RN-06` y Ficha Técnica PDF imprimible.
