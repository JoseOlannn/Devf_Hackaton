# TRAXI Pre-Route + FleetPredict API (`apps/api`)

Backend **FastAPI (Python 3.11+)** con Pydantic v2, motor del **Triángulo No Negociable** (`RN-01`, `RN-04`, `RN-05`), servicio geoespacial **PostGIS + OSRM** con fallback geodésico (`1.22x`), **FleetPredict** (**XGBoost + SHAP**, `RN-02`), gobernanza auditable (`RN-03`) y **Handoff Digital TRAXI** (`RN-06`).

## Comandos Locales (Fase 2)

```powershell
# 1. Crear entorno virtual Python 3.11 e instalar dependencias
uv venv --python 3.11 apps/api/.venv
uv pip install --python apps/api/.venv/Scripts/python.exe -r apps/api/requirements.txt

# 2. Entrenar modelo sintetico XGBoost + SHAP (1,800 registros)
Push-Location apps/api
.\.venv\Scripts\python.exe -m app.ml.train_model

# 3. Ejecutar suite pytest (RN-01..RN-06, ML, RBAC, OSRM fallback)
.\.venv\Scripts\python.exe -m pytest -v

# 4. Levantar API FastAPI en desarrollo
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
Pop-Location
```

Documentación interactiva OpenAPI 3.1 disponible en `http://localhost:8000/docs`.
