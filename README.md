- Documento de requerimientos (SRS): https://docs.google.com/document/d/1iZ7iHkZ_oRCma0CQiVxFVixgfcFKHgcBUOKGQuy5IKM/edit?usp=sharing
<p align="center">
  <img src="docs/assets/routix-banner.svg" alt="Routix — TRAXI Pre-Route + FleetPredict Banner" width="100%" />
</p>

# <img src="docs/assets/routix-logo.svg" alt="Routix" width="32" align="absmiddle" /> Routix

**Plataforma analítica de viabilidad pre-despliegue geoespacial, diseño Apple Liquid Glass y mantenimiento predictivo vehicular explicable (`XGBoost + SHAP`)** que actúa como **compuerta de certificación obligatoria** antes de liberar rutas y unidades hacia el ecosistema **TRAXI** (*Traxi Business* y *Traxi Audit*) de **Grupo TRAXION** y **Fundación TRAXION** (incluyendo el programa *En Ruta por la Educación* con aulas móviles y rutas corporativas).

---

## Tabla de Contenidos
1. [¿De qué trata el proyecto? (Problema y Solución)](#de-qué-trata-el-proyecto-problema-y-solución)
2. [Stack Tecnológico y Decisiones de Arquitectura](#stack-tecnológico-y-decisiones-de-arquitectura)
3. [Arquitectura y Estructura del Monorepo](#arquitectura-y-estructura-del-monorepo)
4. [Descripción Detallada de Cada Módulo (`RF-01` a `RF-20`)](#descripción-detallada-de-cada-módulo-rf-01-a-rf-20)
5. [Rendimiento y Optimizaciones Verificadas](#rendimiento-y-optimizaciones-verificadas)
6. [Arranque Rápido Full-Stack (Backend + Frontend SIN Docker)](#arranque-rápido-full-stack-backend--frontend-sin-docker)
7. [Todas las Alternativas de Arranque (Sin Docker y Con Docker)](#todas-las-alternativas-de-arranque-sin-docker-y-con-docker)
8. [Variables de Entorno (`.env.local` / `.env`)](#variables-de-entorno-envlocal--env)
9. [Guion Rápido de Demo para Hackatón (60 Segundos)](#guion-rápido-de-demo-para-hackatón-60-segundos)
10. [Roles del Sistema (`RBAC` — 5 Perfiles)](#roles-del-sistema-rbac--5-perfiles)
11. [Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)](#las-6-reglas-de-negocio-inquebrantables-rn-01-a-rn-06)
12. [Modelo de Datos (PostgreSQL + PostGIS + Storage)](#modelo-de-datos-postgresql--postgis--storage)
13. [Datos Semilla y Escenarios de Demo (México)](#datos-semilla-y-escenarios-de-demo-méxico)
14. [Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)](#pipeline-machine-learning-fleetpredict-xgboost--shap)
15. [Referencia de Endpoints REST (`/api/v1`)](#referencia-de-endpoints-rest-apiv1)
16. [Pruebas Automatizadas (`pytest`, `tsc`, `next build`)](#pruebas-automatizadas-pytest-tsc-next-build)
17. [Solución de Problemas Frecuentes (Troubleshooting)](#solución-de-problemas-frecuentes-troubleshooting)
18. [Bitácora de Ingeniería de Prompts y QA](docs/BITACORA_PROMPTS.md)
19. [Estado del Roadmap por Fases](#estado-del-roadmap-por-fases)

---

## ¿De qué trata el proyecto? (Problema y Solución)

### El Problema Operativo
Desplegar un **Aula Móvil** (*En Ruta por la Educación*) o abrir una **ruta corporativa TRAXI** involucra riesgos críticos que hoy suelen evaluarse de forma dispersa en hojas de cálculo, correos y llamadas:
- Enviar una unidad a una localidad sin **patio nocturno perimetralmente seguro** en zonas con alerta estatal `Alto`.
- Iniciar operación sin **convenio firmado (`INEA` / `INAEBA`)** o sin **permiso municipal de estacionamiento**.
- Desplegar un vehículo con riesgo mecánico latente a más de **50 km** del taller aliado más cercano, elevando el costo de rescate y dejando a la comunidad sin servicio.
- Carecer de trazabilidad sobre **quién aprobó qué, con qué puntajes y si su dictamen sigue vigente (< 90 días)**.

### La Solución: **Routix**
El sistema sustituye evaluaciones manuales y fragmentadas por una **capa analítica auditable extremo a extremo** organizada en tres pilares:

1. **Motor del "Triángulo No Negociable"**: pondera *Seguridad y Resguardo Nocturno*, *Soporte Técnico / Conectividad / Energía* y *Acreditación Institucional* + factores externos, aplicando **vetos automáticos (`RN-01`)** que marcan `Rojo / No Viable` si falla cualquiera de los 3 bloqueantes críticos, sin importar qué tan alto sea el promedio aritmético.
2. **FleetPredict (`XGBoost + SHAP`)**: predice la probabilidad de falla mecánica en los próximos **30–90 días** a partir de telemetría vehicular y códigos **OBD-II SAE J2012**, explica el peso exacto de cada variable con valores **SHAP**, genera órdenes de servicio por subsistema y bloquea (`HTTP 422`) la asignación de unidades `Alto`/`Crítico` a rutas que superen **50 km** de soporte técnico (`RN-02`).
3. **Gobernanza Inmutable y Handoff Digital TRAXI**: obliga dictamen colegiado con justificación en bitácora solo-`INSERT` (`RN-03`), caduca aprobaciones a los **90 días** sin despliegue (`RN-04`) y bloquea (`HTTP 409`) la emisión del paquete JSON OpenAPI + GeoJSON hacia **Traxi Business** y **Traxi Audit** hasta que los 3 candados (`RN-06`) estén en verde.

```mermaid
flowchart LR
    A["1. Alta GIS de Ruta\n(Mapa + 3 Aliados + Demanda Social)"] --> B["2. Triángulo No Negociable\n(Seguridad + Soporte + INEA/Municipio)\nVetos Automáticos RN-01"]
    B --> C["3. FleetPredict IA\n(XGBoost + SHAP + OBD-II SAE J2012)\nCandado Mecánico RN-02 <= 50 km"]
    C --> D["4. Gobernanza y Dictamen\n(Comparador <= 4 rutas + Bitácora RN-03\n+ Vigencia 90 días RN-04)"]
    D -->|"Solo si los 3 candados RN-06\nestán en VERDE"| E["5. Handoff Digital TRAXI\n(Payload OpenAPI/GeoJSON +\nTraxi Business / Audit + Ficha PDF)"]
```

---

## Stack Tecnológico y Decisiones de Arquitectura

| Capa | Tecnologías | Propósito y Decisiones Clave |
|---|---|---|
| **Frontend (`apps/web`)** | **Next.js 15 (App Router)**, **React 19**, **TypeScript estricto**, **Tailwind CSS 3.4**, componentes **Apple Liquid Glass** (`shadcn/ui`) | Shell ancho completo con sidebar macOS colapsable, **Tour Demo Jurado (60s)**, tipado estricto de contratos API e impresión `@media print` para exportar fichas técnicas a PDF sin librerías pesadas. |
| **Visualización y Mapas** | **Leaflet** (**Esri World Street Map + OpenStreetMap fallback + Satélite Esri**, desacoplado para **Mapbox GL JS**) + **OSRM polilíneas viales**, **Recharts** | Trazado de carreteras reales con halo luminoso, auto-encuadre inteligente (`fitBounds` + vista nacional), radios contextuales de cobertura, gráfica radar, barras SHAP y comparativas multicriterio. |
| **Resiliencia Offline y Caché UI** | **IndexedDB** + **`localStorage`**, caché GET en memoria (15 s) + deduplicación de peticiones + actualizaciones optimistas | Levantamiento de checklists en campo sin señal con sincronización diferida y navegación/mutaciones instantáneas en interfaz. |
| **Backend (`apps/api`)** | **FastAPI (Python 3.11)**, **Pydantic v2**, **Uvicorn**, **OpenAPI 3.1** | Validación estricta de esquemas y aplicación inquebrantable de las 6 reglas de negocio (`RN-01`–`RN-06`) en servidor. |
| **Base de Datos y Pool** | **Supabase (PostgreSQL 17 + PostGIS 3.3)**, **`psycopg[binary,pool]`** (`ConnectionPool`) + `InMemoryRepository` | Índices espaciales `GIST`, funciones `ST_Distance`/`ST_DWithin`/KNN (`<->`), pool persistente (`prepare_threshold=None` compatible con Supabase Session Pooler) y modo memoria determinístico para correr en 1 minuto sin Docker. |
| **Enrutamiento Vial** | **PostGIS KNN** + **OSRM público** en paralelo (`ThreadPoolExecutor`) con caché 1 h, cooldown 60 s y **fallback geodésico `× 1.22`** | Distancias viales reales sin bloquear si el servidor público OSRM está lento o saturado. |
| **Machine Learning (MLOps)** | **XGBoost**, **SHAP (`TreeExplainer`)**, **scikit-learn**, **pandas**, **numpy**, **joblib**, catálogo **OBD-II SAE J2012** | Clasificador binario + explicabilidad por predicción en `< 70 ms` con mapeo a 4 subsistemas críticos y órdenes preventivas priorizadas. |
| **Seguridad, Storage y Contratos** | **Supabase Auth (JWT HS256)** + **RBAC 5 perfiles** (`X-Demo-Role` en demo), **RLS**, **Supabase Storage** (`evidencias-traxi`), **JSON Schema**, `docker-compose.yml` | Aislamiento por rol, evidencias documentales reales, bitácora inmutable por trigger SQL y contratos listos para **Traxi Business / Audit**. |

---

## Arquitectura y Estructura del Monorepo

```mermaid
flowchart LR
    subgraph Client["Frontend (apps/web · Next.js 15 + React 19 + Tailwind)"]
        UI["Dashboard · Mapa Leaflet · Radar · SHAP · Comparador · Handoff PDF"]
        OFF["Borradores Campo Offline (IndexedDB + localStorage)"]
        CACHE_WEB["Caché GET + Deduplicación + Estado Optimista"]
        RBAC_UI["Selector Demo RBAC (5 Roles)"]
    end

    subgraph API["Backend & ML (apps/api · FastAPI Python 3.11)"]
        TRI["Motor Triángulo No Negociable (RN-01, RN-04, RN-05)"]
        GEO["Geoespacial (PostGIS + OSRM Cache/Paralelo + Fallback 1.22x)"]
        ML["FleetPredict (XGBoost + SHAP · RN-02)"]
        HAND["Gobernanza & Handoff OpenAPI + Mock (RN-03, RN-06)"]
        POOL["psycopg_pool ConnectionPool + Caché TTL 15s"]
    end

    subgraph Data["Persistencia Dual"]
        PG[("Supabase Cloud / PostgreSQL + PostGIS 10 Tablas + GIST + RLS + Storage")]
        MEM[("InMemoryRepository (Demo instantánea sin Docker ni BD)")]
    end

    UI --> CACHE_WEB --> TRI & GEO & ML & HAND
    OFF -. "Sync" .-> UI
    RBAC_UI --> UI
    TRI & GEO & ML & HAND --> POOL --> PG
    TRI & GEO & ML & HAND -. "API_STORAGE_MODE=memory" .-> MEM
```

```text
Traxion/
├── apps/
│   ├── api/                                  # Backend FastAPI + FleetPredict (Python 3.11)
│   │   ├── app/
│   │   │   ├── auth/rbac.py                  # 5 roles RBAC (X-Demo-Role y Bearer JWT)
│   │   │   ├── db/
│   │   │   │   ├── repository.py             # PostgresRepository (ConnectionPool + TTL cache + LATERAL) + InMemoryRepository
│   │   │   │   └── seed_data.py              # Espejo determinístico de supabase/seed.sql
│   │   │   ├── ml/
│   │   │   │   ├── train_model.py            # Dataset sintético 1,800 reg. + XGBoost
│   │   │   │   └── artifacts/model_metadata.json
│   │   │   ├── routers/                      # auth, routes, triangle, fleet, governance, handoff
│   │   │   ├── schemas/                      # Modelos Pydantic v2 estrictos
│   │   │   ├── services/                     # geospatial, triangle_engine, fleet_ml, handoff_service
│   │   │   ├── config.py                     # Pydantic Settings (.env / .env.local)
│   │   │   └── main.py                       # App FastAPI + OpenAPI 3.1 + lifespan pool + / + /health
│   │   ├── tests/
│   │   │   ├── conftest.py
│   │   │   ├── test_business_rules.py        # 16 pruebas (RN-01..RN-06, disponibilidad, ML, RBAC, OSRM, Copiloto)
│   │   │   └── test_qa_e2e_contracts.py      # 5 pruebas QA (contratos GET, matriz 403 RBAC, errores 404/422 y ciclo E2E)
│   │   ├── Dockerfile
│   │   ├── pyproject.toml
│   │   ├── README.md
│   │   └── requirements.txt
│   └── web/                                  # Frontend Next.js 15 App Router (TypeScript estricto)
│       ├── src/
│       │   ├── app/
│       │   │   ├── icon.svg                  # Ícono Apple Squircle oficial de Routix
│       │   │   ├── page.tsx                  # Dashboard Ejecutivo (/)
│       │   │   ├── rutas/page.tsx            # Módulo 1: Mapa GIS OSRM, Recomendador y Ranking
│       │   │   ├── triangulo/page.tsx        # Módulo 2: Triángulo, Simulador, Radar y Offline
│       │   │   ├── fleetpredict/page.tsx     # Módulo 3: Consola XGBoost+SHAP, What-If y RN-02
│       │   │   ├── gobernanza/page.tsx       # Módulo 4: Comparador <=4 rutas y Bitácora RN-03
│       │   │   ├── handoff/page.tsx          # Módulo 5: Candado RN-06, JSON TRAXI y Ficha PDF
│       │   │   ├── globals.css               # Tailwind + Apple Liquid Glass + @media print PDF
│       │   │   └── layout.tsx                # Fuentes Google + RoleProvider + AppShell
│       │   ├── components/
│       │   │   ├── brand/RoutixLogo.tsx      # Logotipo Apple Squircle SVG reutilizable
│       │   │   ├── dashboard/                # DashboardView + banner ROI preventivo
│       │   │   ├── layout/                   # AppShell (sidebar macOS), RoleSwitcher y DemoTourBar
│       │   │   ├── map/                      # RouteMap + LeafletMapInner (OSRM real + fitBounds)
│       │   │   ├── module1/                  # RoutesModuleView (+ Recomendador 1-clic), Allies, Ranking
│       │   │   ├── module2/                  # TriangleModuleView (+ Guía desbloqueo), Radar, Evidences
│       │   │   ├── module3/                  # FleetPredictModuleView (+ WhatIfSimulatorPanel), SHAP, RN-02
│       │   │   ├── module4/                  # GovernanceModuleView, Comparator, DictamenModal, Audit
│       │   │   ├── module5/                  # HandoffModuleView, ExecutiveTechnicalSheet
│       │   │   └── ui/                       # Button, Card, Badge, Input, StatusBadges accesibles
│       │   ├── context/RoleContext.tsx
│       │   ├── lib/                          # api.ts (GET cache + dedup), supabase.ts, offline-drafts.ts, utils.ts
│       │   └── types/api.ts
│       ├── Dockerfile
│       ├── next.config.ts                    # Lee NEXT_PUBLIC_* desde raíz (.env / .env.local)
│       ├── package.json                      # Incluye dev, dev:clean, build, typecheck
│       ├── README.md
│       └── tsconfig.json
├── docs/
│   ├── BITACORA_PROMPTS.md                   # Bitácora profesional de prompts, trazabilidad y QA E2E
│   └── assets/
│       ├── routix-logo.svg                   # Logotipo Apple Squircle oficial de Routix
│       └── routix-banner.svg                 # Banner arquitectónico Liquid Glass para documentación
├── packages/
│   └── contracts/
│       ├── obd2_sae_j2012_catalog.json       # Taxonomía oficial de códigos OBD-II SAE J2012
│       └── traxi_handoff.schema.json         # Esquema JSON OpenAPI del Handoff TRAXI
├── supabase/
│   ├── config.toml                           # Configuración Supabase CLI
│   ├── migrations/
│   │   ├── 0001_extensions_and_types.sql     # PostGIS, pgcrypto, uuid-ossp, 12 ENUMs
│   │   ├── 0002_core_tables.sql              # 9 tablas core + perfil_usuario + trigger RN-03
│   │   ├── 0003_postgis_functions.sql        # KNN aliados, cobertura, RN-04, vista resumen
│   │   └── 0004_rls_and_storage.sql          # RLS 5 roles + bucket evidencias-traxi
│   └── seed.sql                              # Datos demo de México (5 rutas, 8 aliados, 6 unidades)
├── docker-compose.yml                        # Opcional: PostGIS + servicios app
├── .env.example                              # Plantilla segura sin secretos
└── README.md
```

---

## Descripción Detallada de Cada Módulo (`RF-01` a `RF-20`)

### 0. Dashboard Ejecutivo (`/`)
- **Qué hace**: consolida en una sola vista ejecutiva de ancho completo (con estética **Apple Liquid Glass**) el estado de toda la cartera pre-despliegue con actualización reactiva (`GET /api/v1/dashboard/kpis`).
- **Qué contiene**:
  - **4 KPIs vivos + Banner de Impacto Preventivo (ROI)**: total de rutas candidatas, población objetivo acumulada, expedientes con candado `RN-06` listo, unidades en riesgo `Alto`/`Crítico`, **rescates mecánicos evitados/año**, **ahorro preventivo estimado (MXN)**, **beneficiarios protegidos** y **tasa de cumplimiento**.
  - **Panel analítico con pestañas `Recharts` (`8/4` layout)**: alterna limpiamente entre distribución por estatus de flujo, barreras recurrentes del Triángulo (`RN-01`) y salud predictiva de la flota.
  - **Tabla ejecutiva de cartera (5 columnas claras)**: semáforo, distancia al soporte mecánico más cercano (con alerta visual si supera `50 km`), unidad asignada y acceso directo a inspección GIS.

### 1. Módulo 1 — Rutas Candidatas y Contexto Territorial GIS (`/rutas` · `RF-01` a `RF-04`)
- **Qué hace**: permite dar de alta nuevas rutas candidatas sobre el mapa, visualizar trayectorias viales reales frente a la red de soporte TRAXION y asignar la unidad óptima en 1 clic.
- **Funcionalidades principales**:
  - **Mapa interactivo Leaflet + OSRM real** (selector *Esri World Street Map + respaldo OSM* / *Satélite Esri*): renderiza **polilíneas viales reales** (`GET /api/v1/routes/{id}/road-geometry`) con halo blanco y fallback geodésico curvo, **radios contextuales** de los 3 aliados más cercanos (sin saturación visual) y botones flotantes **`Enfocar Ruta`** (`fitBounds`) / **`Vista Nacional`**.
  - **Panel de Veredicto Ejecutivo y Recomendador 1-Clic (`GET /api/v1/routes/{id}/recommended-units`)**: resume el estatus operativo/veto de la ruta y sugiere la unidad disponible con menor riesgo y cumplimiento estricto de `RN-02` para asignarla al instante.
  - **Alta de Ruta con clic en mapa (`POST /api/v1/routes`)**: captura nombre, operación (`educativa` / `corporativa`), municipio/localidad, coordenadas seleccionadas en mapa, población objetivo, `%` de rezago educativo INEA y duración.
  - **Catálogo Georreferenciado de Aliados (`GET / POST /api/v1/allies`)**: búsqueda y filtros por tipo (`Base TRAXION`, `Taller Mecanico`, `Conectividad`, `Energia`) y radio mínimo de cobertura.
  - **Ranking Social vs. Viabilidad (`GET /api/v1/routes/ranking`)**: ordena automáticamente las rutas combinando prioridad social (población objetivo + rezago educativo) contra puntaje de viabilidad logística.

### 2. Módulo 2 — Motor del Triángulo No Negociable (`/triangulo` · `RF-05` a `RF-09`)
- **Qué hace**: evalúa los 3 ejes estructurales + factores externos, aplica las reglas de veto preventivo **`RN-01`** y reacciona automáticamente a cambios de riesgo (**`RN-05`**).
- **Funcionalidades principales**:
  - **Pilar Seguridad y Resguardo (`PUT /api/v1/routes/{id}/security-checklist`)**: nivel de alerta estatal (`Bajo` / `Medio` / `Alto`), patio nocturno, muros perimetrales, iluminación, cámaras, vigilancia confirmada y apropiación comunitaria. Si la alerta es `Alto` y falta patio perimetralmente seguro, dispara veto automático `RN-01` y degrada rutas aprobadas (`RN-05`).
  - **Pilar Acreditación Institucional (`PUT /api/v1/routes/{id}/institutional`)**: seguimiento de convenio con `INEA` / `INAEBA` (`Pendiente` / `En Tramite` / `Firmado`), permiso municipal (`Aprobado`) y aliados locales vinculados.
  - **Motor Ponderado, Simulación en Vivo y Guía de Desbloqueo (`POST /api/v1/routes/{id}/evaluate-triangle`)**: sincroniza pesos reales de la ruta, proyecta el puntaje en vivo antes de guardar, muestra radar `Recharts` de los 3 ejes y presenta un listado accionable *"Cómo desbloquear a Semáforo Verde"* cuando existe un veto activo.
  - **Repositorio de Evidencias**: adjunta documentación por pilar al bucket `evidencias-traxi` con fecha y autor.
  - **Modo Campo Offline-First (`IndexedDB` + `localStorage`)**: incluye botón **Simular Offline** para guardar borradores de levantamiento en campo sin conexión y sincronizarlos al servidor en un clic al recuperar red.

### 3. Módulo 3 — FleetPredict: IA Predictiva Vehicular (`/fleetpredict` · `RF-10` a `RF-14`)
- **Qué hace**: evalúa la salud mecánica de las unidades (*Aulas Móviles* y *Autobuses*) con Machine Learning explicable, permite simular escenarios **What-If** sin alterar la base de datos y bloquea asignaciones inseguras.
- **Funcionalidades principales**:
  - **Inferencia `XGBoost + SHAP` (`POST /api/v1/fleet/units/{id}/predict`)**: calcula en **`< 70 ms`** probabilidad de falla (30–90 días), nivel de riesgo (`Bajo`, `Medio`, `Alto`, `Critico`) y riesgo desglosado en **4 subsistemas críticos** (`frenos`, `inyeccion`, `generador_electrico`, `enfriamiento`).
  - **Simulador What-If en Vivo (`POST /api/v1/fleet/units/{id}/simulate`)**: desliza en tiempo real temperatura de motor, días sin mantenimiento, consumo (km/L), fallas previas y códigos DTC SAE J2012 para observar el recalculo instantáneo de probabilidad XGBoost y drivers SHAP sin mutar el historial de la unidad.
  - **Explicabilidad SHAP y Órdenes de Servicio**: gráfica horizontal que muestra qué variables aumentan o reducen el riesgo, acompañada de órdenes de mantenimiento ordenadas por severidad.
  - **Ingesta de Telemetría OBD-II SAE J2012 (`POST .../telemetry` y `.../telemetry/upload`)**: captura manual con selector de catálogo oficial SAE J2012 (`P0217`, `C0035`, `P0300`, `P0562`, etc.) o carga directa de archivos **CSV / JSON**, ejecutando recálculo dinámico `RN-05` sobre rutas preasignadas.
  - **Validador Interactivo Unidad-Ruta (`RN-02` y Disponibilidad)**: verifica compatibilidad (`POST /api/v1/fleet/compatibility/check`) y **bloquea con `HTTP 422`** tanto asignar unidades `Alto`/`Crítico` a rutas **> 50 km** (`RN-02`) como asignar unidades en estado `Bloqueada` o `Mantenimiento` (`DISPONIBILIDAD`), liberando automáticamente la unidad previa al reasignar.

### 4. Módulo 4 — Aprobación Colegiada, Trazabilidad y Comparador (`/gobernanza` · `RF-15` a `RF-17`)
- **Qué hace**: concentra la toma de decisiones del Comité Aprobador con trazabilidad legal/auditable.
- **Funcionalidades principales**:
  - **Comparador Multicriterio (`GET /api/v1/routes/compare`)**: compara lado a lado hasta **4 rutas candidatas** (puntaje global, los 3 subíndices, distancia a taller, población beneficiaria y salud de unidad asignada) con gráfica comparativa `Recharts`.
  - **Dictamen Colegiado (`POST /api/v1/routes/{id}/dictamen`)**: modal para emitir dictamen (`Aprobada`, `Condicionada`, `Rechazada`, `Requiere Revalidacion`) bloqueado por RBAC exclusivamente para `direccion_comite` y validando justificación escrita obligatoria (`RN-03`).
  - **Motor de Vigencia 90 Días (`POST /api/v1/routes/enforce-expiry`)**: detecta expedientes aprobados o en evaluación con más de **90 días naturales** sin despliegue físico y los degrada automáticamente a `Requiere Revalidacion` (`RN-04`).
  - **Línea de Tiempo Inmutable (`GET /api/v1/routes/{id}/audit-log`)**: consulta `bitacora_decision` (protegida por trigger SQL anti-`UPDATE`/`DELETE`) mostrando usuario, fecha/hora y snapshot JSON exacto de los puntajes del momento.

### 5. Módulo 5 — Handoff Digital TRAXI y Ficha Técnica PDF (`/handoff` · `RF-18` a `RF-20`)
- **Qué hace**: garantiza que ninguna ruta llegue a operación en TRAXI sin haber superado todas las validaciones técnicas, territoriales y mecánicas.
- **Funcionalidades principales**:
  - **Evaluador del Candado Triple (`RN-06` · `GET /api/v1/routes/{id}/handoff/status`)**: muestra en vivo el estado de los 3 bloqueantes: *(1)* Triángulo en Verde sin vetos, *(2)* Dictamen `Aprobada` vigente (`< 90 días`), *(3)* Unidad asignada válida según `RN-02`.
  - **Visor / Exportación OpenAPI + GeoJSON (`POST /api/v1/routes/{id}/handoff`)**: construye el paquete JSON certificado (geocerca GeoJSON, patio seguro, inventario de unidad, certificación FleetPredict, contactos INEA/municipales y auditoría), permite copiarlo o descargarlo como `.json` y despacharlo al receptor **`POST /api/v1/traxi-mock/handoff`**, devolviendo folio de confirmación `TRAXI-HO-...` registrado en bitácora.
  - **Ficha Técnica Ejecutiva en PDF**: vista imprimible profesional lista para firma y archivo mediante `@media print` (`Exportar / Imprimir Ficha PDF`).

---

## Rendimiento y Optimizaciones Verificadas

La arquitectura implementa optimizaciones de producción para operar fluidamente contra **Supabase Cloud (`us-east-2`)** desde el navegador:
- **Connection Pooling persistente**: `psycopg_pool.ConnectionPool` (`min_size=2`, `max_size=10`, `prepare_threshold=None`) precalentado en el `lifespan` de FastAPI, eliminando handshakes TLS repetidos.
- **Eliminación de consultas N+1**: `list_units` usa un solo query SQL con `LEFT JOIN LATERAL`; `get_route_bundle`, `get_routes_for_comparison` (`WHERE id_ruta = ANY(...)`) y `get_dashboard_snapshot` consolidan lecturas en 1 conexión.
- **Caché TTL de 15 s (Backend y Frontend) + deduplicación**: respuestas en memoria invalidadas al instante en cada `POST`/`PUT`/`DELETE`, más actualizaciones optimistas en React para reflejar dictámenes, evaluaciones e inferencias sin parpadeos.
- **OSRM paralelo con caché 1 h**: llamadas concurrentes (`ThreadPoolExecutor`) con timeout de `1.2 s` y cooldown por host de `60 s`.

| Endpoint medido contra Supabase Cloud (`us-east-2`) | Antes (sin pool / N+1) | Después (Cold / 1ª carga) | Después (Warm / Caché TTL) |
|---|---|---|---|
| `GET /api/v1/dashboard/kpis` | `31,806 ms` | **`254.6 ms`** *(125x más rápido)* | **`5.2 ms`** |
| `GET /api/v1/routes/{id}` | `4,001 ms` | **`406.3 ms`** *(10x más rápido)* | **`5.8 ms`** |
| `GET /api/v1/routes` | `527 ms` | **`20.6 ms`** | **`5.3 ms`** |
| `GET /api/v1/fleet/units` | `Error 500` *(corregido)* | **`192.3 ms`** (`200 OK`) | **`6.0 ms`** |
| `GET /api/v1/routes/compare` *(3 rutas)* | N+1 por ruta | **`172.5 ms`** | **`5.2 ms`** |

---

## Arranque Rápido Full-Stack (Backend + Frontend SIN Docker)

Para levantar toda la plataforma en tu computadora **en menos de 2 minutos sin Docker**, abre **2 terminales** en la raíz del repositorio (`Traxion/`):

### Requisitos Previos
- **Node.js 20+** (probado con `v24.18.0`) y `npm`.
- **`uv`** (recomendado; instala Python 3.11 aislado automáticamente incluso en sistemas con Python 3.14) **o** Python 3.11 / 3.12 instalado.

### Terminal 1 — Levantar Backend FastAPI (`http://localhost:8000`)

#### Windows (PowerShell 5.1+)
```powershell
# 1. Crear entorno virtual Python 3.11 e instalar dependencias (solo la primera vez)
uv venv --python 3.11 apps/api/.venv
uv pip install --python apps/api/.venv/Scripts/python.exe -r apps/api/requirements.txt

# 2. Entrenar modelo XGBoost + SHAP (solo la primera vez o si limpias artifacts)
Push-Location apps/api
.\.venv\Scripts\python.exe -m app.ml.train_model

# 3. Modo Demo sin BD (omite API_STORAGE_MODE si ya configuraste .env.local con Supabase)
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
Es la descrita en el bloque superior. No requiere PostgreSQL, Supabase ni Docker: `InMemoryRepository` carga exactamente los mismos datos de México (`5` rutas, `8` aliados, `6` unidades, bitácora) y ejecuta toda la lógica geoespacial y de ML en memoria.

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
   *(Verás `PostgresRepository` activo con pool persistente; si alguna vez falla internet, `API_STORAGE_MODE=auto` hace fallback automático a memoria).*
5. Arranca **Terminal 2 (Frontend)**:
   ```powershell
   cd apps/web
   npm run dev:clean
   ```
   > [`apps/web/next.config.ts`](apps/web/next.config.ts) lee automáticamente las variables `NEXT_PUBLIC_*` desde `.env.local` en la raíz (nunca expone `DATABASE_URL` ni llaves privadas al navegador).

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
Requiere **Docker Desktop** encendido *(monta `packages/contracts` en modo lectura y lee `GEMINI_API_KEY` / `GEMINI_MODEL` si están definidos en `.env`)*:
```powershell
Copy-Item .env.example .env
docker compose config -q
docker compose up -d db              # Solo PostgreSQL + PostGIS con migraciones y seed automáticos
# o todo el stack en contenedores:
docker compose --profile app up -d --build
```

### Despliegue en Vercel (Frontend) + Render/Railway (Backend)
1. **Frontend (`apps/web` en Vercel)**: importa el repositorio en Vercel, configura **Root Directory = `apps/web`** *(usa [`apps/web/vercel.json`](apps/web/vercel.json))* y define:
   - `NEXT_PUBLIC_API_URL` *(URL HTTPS de tu backend FastAPI desplegado)*
   - `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `ENABLE_DEMO_RBAC=true` *(opcional para demo de 5 roles)*
2. **Backend (`apps/api` en Render / Railway / Fly.io)**: despliega con [`apps/api/Dockerfile`](apps/api/Dockerfile) *(porque `xgboost` + `shap` superan el límite serverless de 250 MB de Vercel)*. La API ya acepta por defecto orígenes `https://*.vercel.app` mediante `CORS_ORIGIN_REGEX`.

---

## Variables de Entorno (`.env.local` / `.env`)

Plantilla completa en [`.env.example`](.env.example):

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
| `OSRM_TIMEOUT_SECONDS` | Timeout de petición OSRM antes de usar fallback vial | `1.2` |
| `ROAD_DISTANCE_FALLBACK_FACTOR` | Factor multiplicador geodésico sin OSRM | `1.22` |
| `ENABLE_DEMO_RBAC` | Selector rápido de 5 roles con `X-Demo-Role` | `true` |
| `GEMINI_API_KEY` | Llave opcional Google Gemini para **Routix Copilot** *(si está vacía usa motor determinístico en vivo)* | `""` |
| `GEMINI_MODEL` | Modelo Gemini usado por `/api/v1/copilot/ask` | `gemini-2.5-flash` |

---

## Guion Rápido de Demo para Hackatón (60 Segundos)

> **Atajo integrado en la UI**: pulsa el botón **`Demo Jurado (60s)`** en la barra superior para abrir el tour guiado interactivo de 5 pasos con cambio automático de rol RBAC y ruta seleccionada.

1. **`/` (Dashboard + ROI)**: muestra las 5 rutas precargadas, el banner **Impacto Preventivo Estimado** (rescates evitados y ahorro MXN), la población objetivo y el panel analítico con pestañas.
2. **`/rutas` (Módulo 1)**: selecciona *Ruta 27* (trayectorias viales OSRM reales y 3 aliados cercanos) y luego *Ruta Costa Remota* (alerta automática `> 50 km`), probando el **Recomendador de Unidad Óptima en 1 clic**.
3. **`/triangulo` (Módulo 2)**: abre *Ruta Sierra Alta* (`81.4/100`, pero **Veto `RN-01` Rojo** por alerta estatal `Alto` sin patio nocturno con la guía *"Cómo desbloquear a Semáforo Verde"*); pulsa **Simular Offline** y sincroniza un borrador al volver en línea.
4. **`/fleetpredict` (Módulo 3)**: selecciona `AM-103` (`Alto`) o `AM-104` (`Critico`) para inspeccionar barras **SHAP**, mueve el **Simulador What-If** en tiempo real y demuestra el bloqueo **`RN-02` (`HTTP 422`)** intentando asignarla a *Ruta Costa Remota*.
5. **`/gobernanza` + `/handoff` (Módulos 4 y 5)**: compara rutas lado a lado, ejecuta **Vigencia 90 Días (`RN-04`)** sobre *Ruta Norte Histórica*, cambia al rol **Dirección / Comité Aprobador**, selecciona *Ruta 27*, pulsa **Emitir Handoff Digital a TRAXI** (`TRAXI-HO-...`) y genera el PDF con **Exportar / Imprimir Ficha PDF**.

---

## Roles del Sistema (`RBAC` — 5 Perfiles)

En modo demo (`ENABLE_DEMO_RBAC=true`), cambia de perfil al instante desde la barra superior del Frontend o enviando `X-Demo-Role: <rol>` a la API (también soporta Bearer JWT HS256 de Supabase Auth):

| Rol (`X-Demo-Role`) | Usuario Demo Semilla | UUID | Permisos Principales |
|---|---|---|---|
| `planeador_rutas` | Sofia Mendoza (`planeador@traxion.demo`) | `...1101` | Alta de rutas, catálogo de aliados, ranking, evaluación inicial Triángulo. *(Por defecto sin cabecera).* |
| `responsable_seguridad` | Carlos Herrera (`seguridad@traxion.demo`) | `...1102` | Checklist de seguridad/pernocta (`PUT /security-checklist`), alertas `Alto` y vetos `RN-01`. |
| `gestor_flota` | Alejandro Vega (`flota@traxion.demo`) | `...1103` | Telemetría OBD-II (manual y CSV/JSON), `FleetPredict` y asignación/bloqueo `RN-02`. |
| `enlace_institucional` | Mariana Torres (`enlace@traxion.demo`) | `...1104` | Convenios `INEA`/`INAEBA`, permisos municipales y aliados locales (`PUT /institutional`). |
| `direccion_comite` | Roberto Salinas (`direccion@traxion.demo`) | `...1105` | Dictamen colegiado (`POST /dictamen`), vigencia `RN-04`, autorización Handoff TRAXI (`POST /handoff`) y acceso total. |

> Cualquier llamada con un rol no autorizado devuelve **`HTTP 403 Forbidden`**.

---

## Las 6 Reglas de Negocio Inquebrantables (`RN-01` a `RN-06`)

Todas están forzadas en **FastAPI + PostgreSQL** (nunca solo en frontend) y cubiertas por pruebas `pytest`:

1. **`RN-01` (Veto Preventivo del Triángulo)**: aunque el promedio supere `75/100`, la ruta pasa automáticamente a `Rojo` (`tiene_veto_activo = true`) si falta patio nocturno perimetralmente seguro en alerta `Alto`, falta convenio `Firmado` (en rutas educativas) o permiso municipal `Aprobado`, o no hay `Base TRAXION`/`Taller Mecanico` dentro de su radio de cobertura.
2. **`RN-02` (Restricción Mecánica > 50 km)**: bloquea (`HTTP 422`) asignar unidades con riesgo `Alto` o `Critico` a rutas cuyo soporte mecánico más cercano supere `50.0 km`.
3. **`RN-03` (Auditoría Obligatoria Inmutable)**: todo dictamen exige `justificacion_detalle` no vacía, usuario `direccion_comite` y registro solo-`INSERT` en `bitacora_decision` con `snapshot_puntajes` (el trigger SQL `trg_bitacora_inmutable` bloquea `UPDATE`/`DELETE` con código `42501`).
4. **`RN-04` (Vigencia de 90 Días)**: degrada rutas `Aprobada` o `En Evaluacion` con `> 90` días naturales sin despliegue físico a `Requiere Revalidacion` y lo registra en bitácora.
5. **`RN-05` (Recálculo Dinámico)**: registrar alerta estatal `Alto` o ingresar DTC OBD-II de alta severidad en una unidad asignada recalcula automáticamente viabilidad/compatibilidad, degrada si aplica y emite `alertas_tecnicas`.
6. **`RN-06` (Candado Handoff TRAXI)**: bloquea (`HTTP 409`) el envío a TRAXI hasta cumplir simultáneamente: Triángulo `Verde` sin vetos activos, dictamen `Aprobada` vigente (`< 90` días) y unidad validada bajo `RN-02`.

---

## Modelo de Datos (PostgreSQL + PostGIS + Storage)

Migraciones SQL en [`supabase/migrations/`](supabase/migrations/):

| Tabla / Objeto | Rol en el Esquema | Puntos Clave |
|---|---|---|
| `ruta_candidata` | Expediente principal de ruta | `GEOGRAPHY(POINT, 4326)` + índice `GIST`, población, rezago `%`, `estatus_flujo`, `puntaje_global`, unidad preasignada. |
| `evaluacion_triangulo` | Evaluaciones ponderadas | Scores de los 3 ejes + externos, `pesos_config` (`JSONB`), `tiene_veto_activo`, `detalle_veto`, `semaforo`. |
| `checklist_seguridad_resguardo` | Seguridad territorial y pernocta | `nivel_alerta_estatal`, patio nocturno, muros, iluminación, cámaras, vigilancia y `evidencia_urls`. |
| `convenio_institucional` | Acreditación y permisos locales | `entidad_educativa` (`INEA`/`INAEBA`), estatus de convenio, permiso municipal, aliados locales y vigencia. |
| `aliado_soporte` | Catálogo de auxilio técnico | `Base TRAXION`, `Taller Mecanico`, `Conectividad`, `Energia` con `GEOGRAPHY(POINT, 4326)` + `GIST` y `radio_cobertura_km`. |
| `unidad_flota` | Inventario vehicular TRAXI | Aulas Móviles y Autobuses (`numero_economico`, año modelo, kilometraje, horas de operación, disponibilidad). |
| `telemetria_obd` | Lecturas OBD-II SAE J2012 | Temperatura motor (°C), consumo (km/L), `codigos_dtc_obd` (`JSONB`), días sin mantenimiento, fallas previas 12m. |
| `prediccion_fleetpredict` | Salida IA explicable | `probabilidad_falla` (0–1), `nivel_riesgo`, `componentes_criticos`, `factores_explicativos_shap`, órdenes preventivas. |
| `bitacora_decision` | Auditoría histórica inmutable | `snapshot_puntajes` (`JSONB`), `justificacion_detalle`, trigger `trg_bitacora_inmutable`, `folio_handoff_traxi`. |
| `perfil_usuario` | Perfiles RBAC del sistema | Vincula `auth.users` / usuarios demo con los 5 roles operativos (`0004_rls_and_storage.sql`). |
| **Funciones PostGIS y Vista** | Lógica geoespacial en BD | `fn_aliados_mas_cercanos` (`<->` KNN), `fn_soporte_mecanico_en_cobertura`, `fn_distancia_soporte_mecanico_km`, `fn_aplicar_vigencia_90_dias` y vista `vw_resumen_rutas_viabilidad` (`security_invoker = true`). |
| **Storage Privado** | Evidencias documentales | Bucket `evidencias-traxi` (`10 MiB`, formatos `pdf/jpeg/png/webp`). |

---

## Datos Semilla y Escenarios de Demo (México)

Precargados en [`supabase/seed.sql`](supabase/seed.sql) y [`apps/api/app/db/seed_data.py`](apps/api/app/db/seed_data.py):

### 5 Rutas Candidatas
| Ruta Candidata | UUID | Ubicación | Regla que Demuestra |
|---|---|---|---|
| **Ruta 27 - Comunidad Rural Guanajuato** | `66666666-6666-4666-8666-666666666601` | Aldama, Irapuato, Gto (~12.6 km) | **Verde / Aprobada** + `AM-101` (`Bajo`) → **Lista para Handoff `RN-06`**. |
| **Ruta Sierra Alta** | `66666666-6666-4666-8666-666666666602` | Santa Rosa, Guanajuato (~20.3 km) | Score > 75 sin patio en alerta `Alto` → **`RN-01` Veto Automático**. |
| **Ruta Costa Remota** | `66666666-6666-4666-8666-666666666603` | Alvarado, Ver (**~72.0 km**) | Distancia > 50 km → **`RN-02` Bloqueo `422`** para `AM-103`/`AM-104`. |
| **Ruta Valle Central** | `66666666-6666-4666-8666-666666666604` | Tepotzotlán, EdoMex (~6.4 km) | **Condicionada / Semáforo Rojo (`RN-01`)** por permiso municipal `En Tramite` (requiere `Aprobado`). |
| **Ruta Norte Histórica** | `66666666-6666-4666-8666-666666666605` | Tlajomulco, Jal (~15.8 km) | Dictamen de **96 días** sin despliegue → **`RN-04` Caducidad**. |

### 6 Unidades de Flota (`Aula Movil` y `Autobus de Transporte`)
| Económico | Tipo / Modelo | Kilometraje | Códigos DTC Semilla | Probabilidad Falla / Riesgo / Estatus |
|---|---|---|---|---|
| **AM-101** | Aula Móvil 2023 | 42,500 km | Sin códigos | `11.8%` · **`Bajo`** · `Asignada` *(Ruta 27)* |
| **AM-102** | Aula Móvil 2022 | 98,400 km | `P0420` (inyección/catalizador) | `44.2%` · **`Medio`** · `Asignada` *(Ruta Sierra Alta)* |
| **AM-103** | Aula Móvil 2020 | 184,200 km | `P0217`, `P0562` | `76.4%` · **`Alto`** · `Disponible` |
| **AM-104** | Aula Móvil 2019 | 241,600 km | `P0217`, `C0035`, `P0300` | `91.5%` · **`Critico`** · `Bloqueada` |
| **AB-201** | Autobús 2024 | 28,900 km | Sin códigos | `8.4%` · **`Bajo`** · `Asignada` *(Ruta Valle Central)* |
| **AB-202** | Autobús 2021 | 152,000 km | `C0035`, `P0300` | `72.8%` · **`Alto`** · `Mantenimiento` |

---

## Pipeline Machine Learning: FleetPredict (`XGBoost` + `SHAP`)

- **Entrenamiento reproducible**: [`apps/api/app/ml/train_model.py`](apps/api/app/ml/train_model.py) genera `1,800` registros sintéticos (`seed=42`) con correlaciones físicas realistas entre `16` variables (kilometraje, horas de operación, temperatura de refrigerante, consumo km/L, días sin mantenimiento, fallas previas y severidad/subsistema de códigos en [`packages/contracts/obd2_sae_j2012_catalog.json`](packages/contracts/obd2_sae_j2012_catalog.json)).
- **Métricas verificadas** ([`apps/api/app/ml/artifacts/model_metadata.json`](apps/api/app/ml/artifacts/model_metadata.json)): **ROC-AUC `0.8744`**, **F1-Score `0.8652`**, latencia de inferencia + `shap.TreeExplainer` **`< 70 ms`** (objetivo SRS: `< 3 s`).
- **Contratos de salida**: [`packages/contracts/traxi_handoff.schema.json`](packages/contracts/traxi_handoff.schema.json) estandariza el paquete final enviado a TRAXI.

---

## Referencia de Endpoints REST (`/api/v1`)

| Módulo | Método y Ruta | Roles Permitidos | Descripción |
|---|---|---|---|
| **Sistema** | `GET /` · `GET /health` | Público | Metadatos de API y estado de salud. |
| **RBAC** | `GET /api/v1/auth/demo-users` · `GET /api/v1/auth/me` | Público / Auth | Perfiles demo y rol activo. |
| **Mód. 1** | `GET /api/v1/routes` · `POST /api/v1/routes` | Auth / `planeador_rutas`, `direccion_comite` | Lista o crea rutas candidatas. |
| **Mód. 1** | `GET /api/v1/routes/ranking` | Autenticado | Ranking impacto social vs. viabilidad. |
| **Mód. 1** | `GET /api/v1/routes/{id}` · `GET .../nearest-allies` · `GET .../road-geometry` | Autenticado | Expediente + GeoJSON, top-3 aliados cercanos y polilíneas viales OSRM reales. |
| **Mód. 1** | `GET /api/v1/routes/{id}/recommended-units` | Autenticado | Ranking de unidades disponibles elegibles (`RN-02`) con botón de asignación 1-clic. |
| **Mód. 1** | `GET /api/v1/allies` · `POST /api/v1/allies` | Lectura / `planeador_rutas`, `gestor_flota`, `direccion_comite` | Catálogo georreferenciado de aliados con filtros. |
| **Mód. 2** | `PUT /api/v1/routes/{id}/security-checklist` | `responsable_seguridad`, `direccion_comite` | Checklist seguridad + recálculo automático `RN-05`. |
| **Mód. 2** | `PUT /api/v1/routes/{id}/institutional` | `enlace_institucional`, `direccion_comite` | Convenio INEA/INAEBA y permiso municipal. |
| **Mód. 2** | `POST /api/v1/routes/{id}/evaluate-triangle` | Evaluadores / Comité | Evalúa Triángulo ponderado y vetos `RN-01`. |
| **Mód. 3** | `GET /api/v1/fleet/units` · `GET /api/v1/fleet/dtc-catalog` | Autenticado | Flota completa, última telemetría/predicción y catálogo SAE J2012. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/telemetry` · `.../upload` | `gestor_flota`, `direccion_comite` | Ingesta manual o archivo CSV/JSON + recálculo `RN-05`. |
| **Mód. 3** | `POST /api/v1/fleet/units/{id}/predict` · `.../simulate` | `gestor_flota`, `direccion_comite` (predict) / Auth (simulate) | Inferencia `XGBoost + SHAP` persistente o simulación What-If sin escritura en BD. |
| **Mód. 3** | `POST /api/v1/fleet/compatibility/check` · `POST .../assign-unit` | Auth / `gestor_flota`, `direccion_comite` | Valida o asigna unidad (`HTTP 422` si viola `RN-02` o disponibilidad). |
| **Mód. 4** | `GET /api/v1/routes/compare?ids=...` | Autenticado | Comparador multicriterio lado a lado (1 a 4 rutas). |
| **Mód. 4** | `POST /api/v1/routes/enforce-expiry` | `direccion_comite`, `planeador_rutas` | Degrada rutas >90 días sin despliegue (`RN-04`). |
| **Mód. 4** | `POST /api/v1/routes/{id}/dictamen` · `GET .../audit-log` | `direccion_comite` / Auth | Dictamen `RN-03` y bitácora inmutable. |
| **Mód. 5** | `GET /api/v1/routes/{id}/handoff/status` · `POST .../handoff` | Auth / `direccion_comite` | Candado `RN-06` y emisión a TRAXI (`HTTP 409` si bloqueado). |
| **Mód. 5** | `POST /api/v1/traxi-mock/handoff` | Público / Interno | Receptor simulado Traxi Business & Audit. |
| **Mód. 5** | `GET /api/v1/dashboard/kpis` | Autenticado | KPIs ejecutivos reactivos + `roi_estimado` (rescates y ahorro MXN). |
| **Copiloto** | `GET /api/v1/copilot/status` · `POST /api/v1/copilot/ask` | Autenticado | Asistente IA en vivo (`Gemini API` si existe `GEMINI_API_KEY` o motor determinístico local). |

---

## Pruebas Automatizadas (`pytest`, `tsc`, `next build`)

```powershell
# Backend (21 pruebas: 16 reglas/ML/Copiloto + 5 contratos GET, matriz 403 RBAC, 404/422 y flujo E2E)
Push-Location apps/api
.\.venv\Scripts\python.exe -m pytest -v
Pop-Location

# Frontend (verificación estricta TypeScript + build aislado sin tocar .next de dev)
Push-Location apps/web
npx tsc --noEmit
$env:NEXT_DIST_DIR = ".next-build"; npm run build; Remove-Item -Recurse -Force -ErrorAction SilentlyContinue .next-build; Remove-Item Env:NEXT_DIST_DIR -ErrorAction SilentlyContinue
Pop-Location
```

---

## Solución de Problemas Frecuentes (Troubleshooting)

- **Error `Cannot find module './611.js'`, `routes-manifest.json` o `SegmentViewNode` en Next.js**:
  Ocurre si la caché `.next` quedó inconsistente tras ejecutar un `next build` simultáneamente con `next dev`. Detén Next.js (`Ctrl + C`) y arranca con **`npm run dev:clean`** dentro de `apps/web`.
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
- [x] **Fase 2**: Backend FastAPI (32 rutas OpenAPI / 34 operaciones incluyendo `GET /` y `Copilot IA`), RBAC 5 roles, Triángulo No Negociable, PostGIS + OSRM fallback, `train_model.py` (`XGBoost + SHAP`), Handoff TRAXI + Mock y suite `pytest`.
- [x] **Fase 3**: Frontend Next.js — Layout corporativo, selector RBAC, Dashboard Ejecutivo y Módulo 1 (Mapa Leaflet Esri/OSM + radios + 3 aliados más cercanos + ranking).
- [x] **Fase 4**: Frontend Módulos 2 y 3 — Triángulo interactivo (radar Recharts, offline-first IndexedDB) y consola `FleetPredict` (CSV/JSON + gráfica SHAP + validador `RN-02`).
- [x] **Fase 5**: Frontend Módulos 4 y 5 — Comparador de hasta 4 rutas, dictaminación colegiada `RN-03` + bitácora inmutable, envío Handoff TRAXI `RN-06` y Ficha Técnica PDF imprimible.
- [x] **Optimización Full-Stack**: Pool persistente `psycopg_pool`, eliminación de consultas N+1 (`LATERAL`, snapshot, comparador `ANY`), caché TTL 15 s backend/frontend, OSRM paralelo con caché 1 h y estados optimistas en React.
- [x] **Hackathon-Winner Upgrade (`Routix`)**: Estética **Apple Liquid Glass** de ancho completo con sidebar macOS y branding SVG oficial, trazado vial real OSRM + playback animado de despliegue, **Gemelo Digital SVG** interactivo sincronizado con What-If, **Routix Copilot** (listo para `GEMINI_API_KEY` + fallback local), Spotlight `Ctrl+K`, Quick Drawer, Pipeline visual `RN-06`, métricas de **ROI preventivo**, [Bitácora de Prompts y QA](docs/BITACORA_PROMPTS.md) y **Tour Demo Jurado (60s)** (`pytest` **21/21 passed**).
