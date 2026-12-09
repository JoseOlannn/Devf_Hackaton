# TRAXI Pre-Route + FleetPredict API (`apps/api`)

Servicio backend en **FastAPI (Python 3.11+)** que implementa:
- Motor de viabilidad del **Triángulo No Negociable** (`RN-01`, `RN-04`, `RN-05`).
- Enrutamiento geoespacial **PostGIS + OSRM** con fallback geodésico (`1.22x`).
- **FleetPredict** con **XGBoost + SHAP** para predicción de fallas mecánicas (`RN-02`).
- Generación y validación de **Handoff Digital OpenAPI/GeoJSON** hacia Traxi Business / Traxi Audit (`RN-03`, `RN-06`).

> Se implementará en la **Fase 2** tras validar la infraestructura y migraciones de la Fase 1.
