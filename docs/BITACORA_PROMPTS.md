<p align="left">
  <img src="assets/routix-logo.svg" alt="Routix" width="32" align="absmiddle" />
  <strong> Bitácora de Ingeniería de Prompts — Routix (TRAXI Pre-Route + FleetPredict)</strong>
</p>

# Bitácora de Prompts y Evolución Arquitectónica

Registro auditable del diseño dirigido por especificaciones (*Spec-Driven Development*) y la evolución iterativa mediante **prompts estructurados** para construir **Routix**, la plataforma pre-despliegue geoespacial, analítica y de mantenimiento predictivo vehicular previa a **Traxi Business** y **Traxi Audit** (**Grupo TRAXION** y **Fundación TRAXION**).

---

## 1. Propósito y Metodología

Cada funcionalidad del repositorio fue construida en **fases incrementales y verificables** siguiendo cuatro principios de ingeniería asistida por IA:

1. **Especificación antes que código (`Spec-First`)**: definir reglas de negocio inquebrantables (`RN-01`–`RN-06`), roles `RBAC` y contratos `OpenAPI`/`GeoJSON` antes de generar módulos.
2. **Enforce en servidor, nunca solo en UI**: toda regla crítica (vetos `RN-01`, bloqueo mecánico `RN-02`, auditoría `RN-03`, vigencia `RN-04`, recálculo `RN-05` y candado `RN-06`) vive en FastAPI + PostgreSQL/PostGIS.
3. **Cero código incompleto ni bloqueos de demo**: evitar placeholders (`TODO`) y garantizar respaldos automáticos resilientes (`InMemoryRepository` sin Docker, `OSRM` con fallback geodésico `1.22x`, mapas *Esri/OSM* sin API key obligatoria y copiloto con fallback determinístico en vivo).
4. **Evidencia tras cada iteración**: ejecutar pruebas automatizadas (`pytest`, `tsc --noEmit`, `next build` aislado y validación en vivo contra Supabase) antes de cada commit.

---

## 2. Matriz Maestra de Trazabilidad

| Iteración | Fase / Enfoque | Objetivo Principal | Commits Representativos | Validación Aplicada |
|---|---|---|---|---|
| **01** | Arquitectura & Datos (`Supabase` + `PostGIS`) | Monorepo, 9 tablas + `perfil_usuario`, PostGIS KNN, RLS 5 roles y seed de México | `75f6eb6` · `cb33a8a` · `c0383e4` · `8272d09` | Migraciones `0001`–`0004` + `seed.sql` aplicados |
| **02** | Backend FastAPI + ML `FleetPredict` | Motores `RN-01`..`RN-06`, `XGBoost + SHAP`, Handoff OpenAPI y suite `pytest` | `4155ea2` · `f18b4e4` · `3e1e533` · `9522778` | `pytest` (13/13 inicial) + Swagger `:8000/docs` |
| **03** | Integración Supabase Cloud IPv4 & Arranque | Conexión `Session Pooler`, variables `.env.local` seguras y guía sin Docker | `1b7f60e` | Healthcheck Supabase + PostgreSQL vivo |
| **04** | Frontend Next.js 15 (`RF-01`–`RF-20`) | Dashboard, Mapa Leaflet GIS, Triángulo Offline, SHAP, Comparador y PDF | `acfce96` · `a0529b4` · `57034d9` · `a27f958` · `92d753c` | `tsc --noEmit` + `next build` (10/10 páginas) |
| **05** | Resiliencia de Mapas, Build & Caché | Fix rutas `/`, tiles Esri/OSM sin API key, `dev:clean` y `NEXT_DIST_DIR` | `4d22520` · `13cd57b` · `545b9b4` | Mapa interactivo estable en `:3000` |
| **06** | Optimización de Latencia Full-Stack | `psycopg_pool`, eliminación N+1 (`LATERAL`), OSRM paralelo y caché TTL 15 s | `75d183b` · `3c4c29b` | Dashboard `31.8 s → 254 ms` (warm `5.2 ms`) |
| **07** | Documentación Detallada & Marca `Routix` | Alternativas sin Docker, arquitectura por módulos y rebranding a **Routix** | `5438b05` · `e498b03` · `2a2c395` | Validación de comandos y enlaces internos |
| **08** | Rediseño **Apple Liquid Glass** & Full-Width | Squircle SVG oficial, paleta Liquid Glass y sidebar macOS de ancho completo | `8518de4` · `6ec8565` · `d2ed643` · `eca7ce4` · `47e02a9` | `tsc --noEmit` + `next build` (10/10 páginas) |
| **09** | Upgrade Ganador (OSRM Vial + What-If + ROI) | Coherencia `DISPONIBILIDAD`, trazado vial OSRM, recomendador, What-If y Tour 60s | `9391756` · `b95ded3` · `b191198` · `0791d82` | `pytest` (15/15) + SVG brand assets |
| **10** | Hackathon Finale + Copilot Gemini + QA E2E | Gemelo Digital SVG, Playback OSRM, Copiloto `gemini-2.5-flash`, `Ctrl+K`, Pipeline `RN-06`, rutas Docker y QA E2E | `76528b5` · `eea3866` · `fa603ec` · `88b1bfa` · `11c0e58` · `a264f21` | **21/21 `pytest`**, `18/18` GET, Gemini vivo y build |

---

## 3. Catálogo Detallado de Prompts Utilizados

### Iteración 01 — Diseño de Arquitectura Pre-Despliegue, PostGIS y Seed Realista
- **Contexto**: Estructurar desde cero el MVP analítico para evaluar la viabilidad territorial, institucional y mecánica de Aulas Móviles (*En Ruta por la Educación*) y rutas corporativas TRAXI.
- **Prompt profesional utilizado**:
  ```text
  Actúa como Arquitecto Principal (Full-Stack, GIS y MLOps). Diseña e implementa en un
  monorepo reproducible la Fase 1 de TRAXI Pre-Route + FleetPredict:
  1. Estructura modular (apps/web en Next.js App Router + TypeScript, apps/api en FastAPI,
     supabase/ con PostgreSQL + PostGIS y packages/contracts con JSON Schema y catálogo SAE J2012).
  2. Migraciones SQL estrictas con llaves foráneas, índices espaciales GIST, funciones PostGIS KNN
     para los 3 aliados más cercanos, trigger de inmutabilidad en bitacora_decision y políticas RLS
     para los 5 perfiles RBAC.
  3. Script seed.sql con 5 rutas mexicanas reales, 8 aliados TRAXION y 6 unidades vehiculares que
     demuestren en vivo vetos RN-01, bloqueo mecánico >50 km RN-02 y caducidad de 90 días RN-04.
  ```
- **Resultado**: Esquema completo en [`supabase/migrations/`](../supabase/migrations/), contratos en [`packages/contracts/`](../packages/contracts/) y datos semilla en [`supabase/seed.sql`](../supabase/seed.sql).

### Iteración 02 — Motor de Reglas Inquebrantables (`RN-01`–`RN-06`) y `FleetPredict` (`XGBoost + SHAP`)
- **Contexto**: Garantizar que ninguna regla crítica dependiera del frontend y que la predicción vehicular fuera explicable en menos de 3 segundos.
- **Prompt profesional utilizado**:
  ```text
  Implementa el backend completo en FastAPI (Pydantic v2) aplicando estrictamente las 6 reglas
  de negocio en servidor (RN-01 a RN-06) y cubriéndolas con pruebas pytest aisladas:
  - Motor del Triángulo No Negociable con pesos configurables y recálculo dinámico (RN-05).
  - Script reproducible train_model.py (1,800 registros OBD-II SAE J2012) con XGBoost + SHAP
    TreeExplainer (<100 ms) y órdenes preventivas priorizadas por subsistema.
  - Validador Unidad-Ruta con bloqueo HTTP 422 si una unidad Alto/Crítico supera 50 km (RN-02).
  - Gobernanza con bitácora inmutable (RN-03), degradación a los 90 días (RN-04) y candado HTTP 409
    para emitir el payload OpenAPI/GeoJSON hacia el receptor Mock de Traxi Business & Audit (RN-06).
  ```
- **Resultado**: Servicios y routers en [`apps/api/app/`](../apps/api/app/), modelo ML en [`apps/api/app/ml/train_model.py`](../apps/api/app/ml/train_model.py) y suite de reglas en [`apps/api/tests/test_business_rules.py`](../apps/api/tests/test_business_rules.py).

### Iteración 03 — Conexión Segura a Supabase Cloud (IPv4 Pooler) y Configuración Local
- **Contexto**: Conectar la API y el cliente web con la base real en Supabase Cloud respetando el protocolo de manejo de secretos (`.env.local` fuera de Git).
- **Prompt profesional utilizado**:
  ```text
  Configura la integración limpia entre Next.js, FastAPI y Supabase Cloud:
  - Adapta apps/web/next.config.ts y apps/api/app/config.py para leer .env.local en la raíz sin
    exponer DATABASE_URL ni llaves privadas al navegador.
  - Resuelve compatibilidad IPv4 mediante Session Pooler de Supabase y modo fallback auto -> memory
    para trabajar sin interrupciones cuando no exista conexión a internet.
  - Verifica conectividad de lectura y escritura contra PostgreSQL + PostGIS sin exponer secretos.
  ```
- **Resultado**: Soporte dual (`postgres` / `memory`), compatibilidad `prepare_threshold=None` para Supabase Pooler y plantilla segura [`.env.example`](../.env.example).

### Iteración 04 — Frontend Completo (`RF-01` a `RF-20`), Modo Offline y Ficha PDF
- **Contexto**: Implementar las 5 vistas operativas y el Dashboard Ejecutivo con soporte de levantamiento de campo sin conexión.
- **Prompt profesional utilizado**:
  ```text
  Construye la aplicación web en Next.js 15 + TypeScript estricto cubriendo los módulos RF-01 a RF-20:
  - Selector de los 5 perfiles RBAC para demostración auditable.
  - Módulo 1: Mapa interactivo Leaflet con creación de rutas por clic, 3 aliados cercanos y ranking.
  - Módulo 2: Evaluación del Triángulo con gráfica radar Recharts, evidencias y borradores offline
    en IndexedDB/localStorage sincronizables al recuperar red.
  - Módulo 3: Consola FleetPredict (carga CSV/JSON OBD-II, gráfica SHAP y validador RN-02).
  - Módulos 4 y 5: Comparador de hasta 4 rutas, dictamen modal RN-03, timeline inmutable, visor
    JSON Handoff TRAXI y ficha técnica imprimible (@media print) lista para exportación PDF.
  ```
- **Resultado**: Implementación integral de [`apps/web/src/app/`](../apps/web/src/app/) y [`apps/web/src/components/`](../apps/web/src/components/) con `tsc --noEmit` y `next build` en verde.

### Iteración 05 — Resiliencia de Mapas Sin API Keys y Estabilidad de Compilación Next.js
- **Contexto**: Evitar marcas de agua de Carto o errores de caché `.next` cuando se compila durante desarrollo activo en Windows.
- **Prompt profesional utilizado**:
  ```text
  Diagnostica y corrige dos bloqueos detectados en pruebas locales:
  1. Sustituye tiles que exigen API key por capas keyless estables (Esri World Street Map,
     OpenStreetMap como respaldo automático ante tileerror y Satélite Esri), agregando ResizeObserver.
  2. Habilita ruta GET / informativa en FastAPI e incorpora script npm run dev:clean y builds
     aislados por variable NEXT_DIST_DIR para evitar colisiones de chunks Webpack/RSC en desarrollo.
  ```
- **Resultado**: Mapa GIS sin marcas de agua y compilación aislada libre de colisiones en [`apps/web/package.json`](../apps/web/package.json).

### Iteración 06 — Optimización de Latencia Full-Stack (`31.8 s → 254 ms`)
- **Contexto**: Al conectar con Supabase Cloud (`us-east-2`), las consultas N+1 y handshakes TLS por petición degradaban la fluidez de la UI.
- **Prompt profesional utilizado**:
  ```text
  Perfila y elimina la latencia de respuesta entre frontend, FastAPI y Supabase Cloud:
  - Reutiliza conexiones con psycopg_pool.ConnectionPool precalentado en el lifespan de FastAPI.
  - Reescribe consultas N+1 en list_units, comparador (WHERE id = ANY) y dashboard snapshot usando
    LEFT JOIN LATERAL y consultas consolidadas.
  - Añade caché TTL de 15 s con invalidación automática al mutar datos, llamadas OSRM concurrentes
    con ThreadPoolExecutor y actualizaciones optimistas en React para respuesta inmediata en pantalla.
  ```
- **Resultado**: Reducción medida de `31,806 ms` a `254.6 ms` en carga fría (`5.2 ms` en caché warm) documentada en [`README.md`](../README.md).

### Iteración 07 — Documentación Sin Docker y Consolidación de Marca **Routix**
- **Contexto**: Asegurar que cualquier miembro del equipo o juez pueda levantar el proyecto sin Docker en menos de 2 minutos y unificar la identidad bajo **Routix**.
- **Prompt profesional utilizado**:
  ```text
  Redacta una guía técnica exhaustiva en README.md, apps/api/README.md y apps/web/README.md:
  - Incluye arranque rápido full-stack sin Docker (modo memoria) y 4 alternativas adicionales
    (Supabase Cloud, venv tradicional, PostgreSQL local y Docker Compose).
  - Documenta los 5 módulos funcionales, las 6 reglas RN-01..RN-06, catálogo de endpoints REST,
    benchmarks reales y sección de troubleshooting orientada a Windows PowerShell 5.1 y macOS/Linux.
  ```
- **Resultado**: Documentación unificada con enlaces portables en [`README.md`](../README.md), [`apps/api/README.md`](../apps/api/README.md) y [`apps/web/README.md`](../apps/web/README.md).

### Iteración 08 — Diseño **Apple Liquid Glass**, Logotipo Oficial y Layout Ancho Completo
- **Contexto**: Elevar la estética visual con claridad ejecutiva inspirada en Apple macOS / Liquid Glass, aprovechando todo el ancho de pantalla y reduciendo saturación visual.
- **Prompt profesional utilizado**:
  ```text
  Rediseña la interfaz de Routix bajo estética Apple Liquid Glass de alta legibilidad:
  - Diseña el logotipo oficial SVG estilo Apple Squircle (componentes/brand/RoutixLogo.tsx y
    app/icon.svg) junto con tokens glassmorphism (.glass-card, .glass-bar, .glass-segmented).
  - Cambia el shell principal a un sidebar lateral macOS colapsable de ancho completo (edge-to-edge)
    con header contextual compacto.
  - Simplifica el Dashboard Ejecutivo a una tabla escaneable de 5 columnas + tarjeta única de
    analítica con pestañas, maximizando espacio útil en monitores desktop y tablets.
  ```
- **Resultado**: Rediseño completo y activos SVG oficiales en [`docs/assets/routix-logo.svg`](assets/routix-logo.svg) y [`docs/assets/routix-banner.svg`](assets/routix-banner.svg).

### Iteración 09 — Coherencia de Lógica, Trazado Vial OSRM Real, What-If y ROI
- **Contexto**: Cerrar brechas funcionales y matemáticas detectadas antes del hackatón: disponibilidad de flota, simetría artificial en radios del mapa y demostración de valor de negocio.
- **Prompt profesional utilizado**:
  ```text
  Audita la lógica operativa end-to-end y eleva la plataforma al estándar ganador de hackatón:
  1. Corrige asignación de flota: bloquea unidades Bloqueada/Mantenimiento (DISPONIBILIDAD), evita
     duplicidad entre rutas, advierte compatibilidad operativa y agrega recomendador de unidad óptima.
  2. Reemplaza líneas rectas y círculos simétricos en el mapa por geometrías viales reales OSRM,
     radios contextuales y auto-encuadre fitBounds + Vista Nacional.
  3. Añade simuladores What-If en vivo (ML + Triángulo), guía accionable de desbloqueo RN-01,
     indicadores de ROI preventivo (rescates evitados y ahorro MXN) y Tour Demo Jurado de 60s.
  ```
- **Resultado**: Coherencia total de datos entre Supabase/seed/API y 4 mejoras analíticas con 15 pruebas `pytest` en verde.

### Iteración 10 — "Hackathon Finale": Gemelo Digital, Mapa Vivo, Copiloto Gemini y QA E2E
- **Contexto**: Maximizar la interactividad frente al jurado y validar mediante QA automatizado cada recorrido crítico antes del cierre.
- **Prompt profesional utilizado**:
  ```text
  Implementa las capacidades interactivas finales + validación QA automatizada:
  1. Gemelo Digital SVG interactivo en FleetPredict sincronizado en vivo con el simulador What-If.
  2. Playback animado de despliegue vial sobre las polilíneas reales OSRM y filtros rápidos GIS.
  3. Routix Copilot (GET /api/v1/copilot/status y POST /api/v1/copilot/ask) integrado opcionalmente
     con Google Gemini API mediante GEMINI_API_KEY y respaldo determinístico instantáneo grounded en
     las reglas RN-01..RN-06 y datos vivos, más Spotlight Ctrl+K, Toasts, Quick Drawer y Pipeline RN-06.
  4. Suite QA automatizada de contratos GET, matriz RBAC 403, manejo 404/422/400 y ciclo E2E completo.
  ```
- **Resultado**: Plataforma interactiva de extremo a extremo con Copiloto Gemini-ready y cobertura QA completa.

---

## 4. Controles de Calidad, Seguridad e IA Responsable

- **Grounding anti-alucinación en Routix Copilot**: El endpoint [`apps/api/app/routers/copilot.py`](../apps/api/app/routers/copilot.py) inyecta al modelo `gemini-2.5-flash` un snapshot JSON calculado en tiempo real desde la base de datos y las definiciones exactas de `RN-01` a `RN-06`. Ante cualquier ausencia o error de clave externa, el motor determinístico responde en `< 50 ms` con evidencia y accesos directos ejecutables.
- **Higiene de secretos**: Las llaves (`DATABASE_URL`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`) se cargan únicamente en backend desde `.env.local`, se envían por cabecera segura (`x-goog-api-key`, nunca en URL) y jamás se exponen en `GET /api/v1/copilot/status` ni en el cliente navegador.
- **Integridad de auditoría (`RN-03`)**: Ningún flujo operativo permite aprobar rutas con veto activo (`HTTP 409`) ni asignar unidades riesgosas fuera de cobertura mecánica (`HTTP 422`), preservando trazabilidad en `bitacora_decision`.

---

## 5. Resultados Finales de Verificación QA

| Verificación | Alcance | Resultado |
|---|---|---|
| `pytest -v` (`apps/api/tests/`) | 16 reglas de negocio/ML/Copiloto + 5 pruebas QA E2E/RBAC/Contratos (**21 pruebas**) | **21/21 passed** sin advertencias de deprecación |
| Smoke Test Endpoints GET | 18 rutas públicas y protegidas `/api/v1/*` contra Supabase Cloud en vivo | **18/18 `HTTP 200 OK`** |
| Copiloto IA en vivo (`Gemini`) | `GET /api/v1/copilot/status` + `POST /api/v1/copilot/ask` (`gemini-2.5-flash`) | **`HTTP 200 OK`**, cita `RN-01` sobre datos reales |
| `npx tsc --noEmit` (`apps/web`) | Tipado estricto TypeScript en módulos, componentes Liquid Glass y contratos | **Exit 0** |
| `next build` aislado (`.next-build`) | Compilación de producción de las rutas App Router | **10/10** páginas estáticas (**Exit 0**) |
| Auditoría de enlaces Markdown | Cero enlaces locales absolutos de sistema de archivos en documentación del repositorio | **0 coincidencias** |
