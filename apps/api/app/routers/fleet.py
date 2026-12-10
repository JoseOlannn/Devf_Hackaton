"""Endpoints Modulo 3: Telemetria OBD-II, FleetPredict (XGBoost+SHAP) y RN-02."""

from datetime import datetime, timezone
import csv
import io
import json
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.auth.rbac import get_current_user, require_roles
from app.db.repository import DataRepository, get_repository
from app.schemas.common import RolSistema, UserContext
from app.schemas.fleet import (
    CompatibilityCheckRequest,
    CompatibilityResult,
    DtcCodeItem,
    FleetPredictResponse,
    FleetUnitDetail,
    RecommendedUnitItem,
    TelemetryIngestRequest,
    UnitAssignRequest,
)
from app.services.fleet_ml import (
    load_dtc_catalog,
    predict_unit_failure,
    validate_unit_route_compatibility_rn02,
)

router = APIRouter(tags=["Modulo 3: FleetPredict IA"])


def _evaluate_dynamic_unit_alerts_rn05(
    repo: DataRepository, unit: dict[str, Any], prediction: dict[str, Any]
) -> list[str]:
    """RN-05: Verifica rutas preasignadas cuando cambia el riesgo de la unidad."""
    alerts: list[str] = []
    if prediction["nivel_riesgo"] not in ("Alto", "Critico"):
        return alerts

    assigned_routes = repo.get_routes_by_assigned_unit(unit["id_unidad"])
    for route in assigned_routes:
        mech = repo.get_nearest_allies(
            route["id_ruta"], limit=1, solo_mecanicos=True, use_osrm=False
        )
        geo_km = float(mech[0]["distancia_geodesica_km"]) if mech else 999.0
        road_km = float(mech[0]["distancia_vial_estimada_km"]) if mech else 999.0
        compat = validate_unit_route_compatibility_rn02(
            route, unit, prediction["nivel_riesgo"], geo_km, road_km
        )
        if not compat.compatible:
            alerts.append(
                f"RN-05 Alerta Dinamica en '{route['nombre']}': {compat.mensaje}"
            )
            if route["estatus_flujo"] == "Aprobada":
                repo.update_route_fields(route["id_ruta"], {"estatus_flujo": "Condicionada"})
        else:
            alerts.append(
                f"RN-05 Alerta Tecnica en '{route['nombre']}': unidad {unit['numero_economico']} "
                f"escalo a riesgo {prediction['nivel_riesgo']}."
            )
    return alerts


@router.get("/fleet/units", response_model=list[FleetUnitDetail])
def list_fleet_units(
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[FleetUnitDetail]:
    """Lista unidades de flota con su ultima telemetria OBD-II y prediccion."""
    return [FleetUnitDetail(**u) for u in repo.list_units()]


@router.get("/fleet/dtc-catalog")
def get_dtc_catalog(_: UserContext = Depends(get_current_user)) -> dict[str, Any]:
    """Devuelve catalogo estandar de codigos OBD-II SAE J2012."""
    return load_dtc_catalog()


@router.post("/fleet/units/{id_unidad}/telemetry", response_model=FleetPredictResponse)
def ingest_telemetry_manual(
    id_unidad: UUID,
    payload: TelemetryIngestRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(
        require_roles(RolSistema.gestor_flota, RolSistema.direccion_comite)
    ),
) -> FleetPredictResponse:
    """Registra telemetria OBD-II y ejecuta inferencia FleetPredict + RN-05."""
    unit = repo.get_unit(id_unidad)
    if not unit:
        raise HTTPException(status_code=404, detail=f"Unidad {id_unidad} no encontrada.")

    update_fields: dict[str, Any] = {}
    if payload.kilometraje_actual is not None:
        update_fields["kilometraje_actual"] = payload.kilometraje_actual
    if payload.horas_operacion_total is not None:
        update_fields["horas_operacion_total"] = payload.horas_operacion_total
    if update_fields:
        unit = repo.update_unit_fields(id_unidad, update_fields)

    telemetry = repo.save_telemetry(id_unidad, payload.model_dump(mode="json"))
    pred_result = predict_unit_failure(unit, telemetry)
    saved_pred = repo.save_prediction(id_unidad, pred_result)
    saved_pred["latencia_ms"] = pred_result.get("latencia_ms")
    saved_pred["alertas_tecnicas"] = _evaluate_dynamic_unit_alerts_rn05(
        repo, unit, saved_pred
    )
    return FleetPredictResponse(**saved_pred)


@router.post("/fleet/units/{id_unidad}/telemetry/upload", response_model=FleetPredictResponse)
async def ingest_telemetry_file(
    id_unidad: UUID,
    file: UploadFile = File(...),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(
        require_roles(RolSistema.gestor_flota, RolSistema.direccion_comite)
    ),
) -> FleetPredictResponse:
    """Ingesta masiva/archivo CSV o JSON de telemetria OBD-II para una unidad."""
    unit = repo.get_unit(id_unidad)
    if not unit:
        raise HTTPException(status_code=404, detail=f"Unidad {id_unidad} no encontrada.")

    raw_bytes = await file.read()
    text = raw_bytes.decode("utf-8-sig", errors="replace").strip()
    if not text:
        raise HTTPException(status_code=400, detail="El archivo cargado esta vacio.")

    filename = (file.filename or "").lower()
    records: list[TelemetryIngestRequest] = []
    try:
        if filename.endswith(".json") or text.startswith("{") or text.startswith("["):
            parsed = json.loads(text)
            rows = parsed if isinstance(parsed, list) else [parsed]
            records = [TelemetryIngestRequest(**row) for row in rows]
        else:
            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                raw_dtcs = (row.get("codigos_dtc_obd") or "").strip()
                dtcs = []
                if raw_dtcs:
                    if raw_dtcs.startswith("["):
                        dtcs = [DtcCodeItem(**d) for d in json.loads(raw_dtcs)]
                    else:
                        dtcs = [
                            DtcCodeItem(codigo=c.strip())
                            for c in raw_dtcs.replace(";", ",").split(",")
                            if c.strip()
                        ]
                records.append(
                    TelemetryIngestRequest(
                        temperatura_motor_c=float(row["temperatura_motor_c"]),
                        consumo_combustible_km_l=float(row["consumo_combustible_km_l"]),
                        codigos_dtc_obd=dtcs,
                        dias_desde_ultimo_mantenimiento=int(row["dias_desde_ultimo_mantenimiento"]),
                        fallas_previas_12m=int(row["fallas_previas_12m"]),
                    )
                )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Formato CSV/JSON de telemetria invalido: {exc}",
        ) from exc

    if not records:
        raise HTTPException(status_code=422, detail="No se encontraron lecturas validas en el archivo.")

    last_saved = None
    for req in records:
        last_saved = repo.save_telemetry(id_unidad, req.model_dump(mode="json"))

    pred_result = predict_unit_failure(unit, last_saved)  # type: ignore[arg-type]
    saved_pred = repo.save_prediction(id_unidad, pred_result)
    saved_pred["latencia_ms"] = pred_result.get("latencia_ms")
    saved_pred["alertas_tecnicas"] = _evaluate_dynamic_unit_alerts_rn05(
        repo, unit, saved_pred
    )
    return FleetPredictResponse(**saved_pred)


@router.post("/fleet/units/{id_unidad}/predict", response_model=FleetPredictResponse)
def run_fleetpredict(
    id_unidad: UUID,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(
        require_roles(RolSistema.gestor_flota, RolSistema.direccion_comite)
    ),
) -> FleetPredictResponse:
    """Ejecuta prediccion XGBoost + SHAP sobre la ultima telemetria OBD-II de la unidad."""
    unit = repo.get_unit(id_unidad)
    if not unit:
        raise HTTPException(status_code=404, detail=f"Unidad {id_unidad} no encontrada.")
    telemetry = repo.get_latest_telemetry(id_unidad)
    if not telemetry:
        raise HTTPException(
            status_code=400,
            detail=f"La unidad {unit['numero_economico']} aun no tiene lecturas OBD-II.",
        )

    pred_result = predict_unit_failure(unit, telemetry)
    saved_pred = repo.save_prediction(id_unidad, pred_result)
    saved_pred["latencia_ms"] = pred_result.get("latencia_ms")
    saved_pred["alertas_tecnicas"] = _evaluate_dynamic_unit_alerts_rn05(
        repo, unit, saved_pred
    )
    return FleetPredictResponse(**saved_pred)


def _operational_warning(route: dict[str, Any], unit: dict[str, Any]) -> str | None:
    """Detecta desajuste entre tipo de operacion de la ruta y tipo de unidad."""
    tipo_op = str(route.get("tipo_operacion", ""))
    tipo_un = str(unit.get("tipo_unidad", ""))
    if tipo_op == "educativa" and tipo_un != "Aula Movil":
        return (
            f"Advertencia operativa: la ruta es educativa ('En Ruta por la Educacion') "
            f"y la unidad {unit['numero_economico']} es '{tipo_un}' (se recomienda Aula Movil)."
        )
    if tipo_op == "corporativa" and tipo_un == "Aula Movil":
        return (
            f"Advertencia operativa: la ruta es corporativa y la unidad "
            f"{unit['numero_economico']} es un 'Aula Movil'."
        )
    return None


@router.post("/fleet/units/{id_unidad}/simulate", response_model=FleetPredictResponse)
def simulate_telemetry_what_if(
    id_unidad: UUID,
    payload: TelemetryIngestRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> FleetPredictResponse:
    """Simula inferencia XGBoost + SHAP (What-If) en <100ms sin modificar la base de datos."""
    unit = repo.get_unit(id_unidad)
    if not unit:
        raise HTTPException(status_code=404, detail=f"Unidad {id_unidad} no encontrada.")

    sim_unit = dict(unit)
    if payload.kilometraje_actual is not None:
        sim_unit["kilometraje_actual"] = payload.kilometraje_actual
    if payload.horas_operacion_total is not None:
        sim_unit["horas_operacion_total"] = payload.horas_operacion_total

    sim_telemetry = payload.model_dump(mode="json")
    pred_result = predict_unit_failure(sim_unit, sim_telemetry)

    alerts: list[str] = []
    if pred_result["nivel_riesgo"] in ("Alto", "Critico"):
        for route in repo.get_routes_by_assigned_unit(id_unidad):
            mech = repo.get_nearest_allies(
                route["id_ruta"], limit=1, solo_mecanicos=True, use_osrm=False
            )
            geo_km = float(mech[0]["distancia_geodesica_km"]) if mech else 999.0
            road_km = float(mech[0]["distancia_vial_estimada_km"]) if mech else 999.0
            compat = validate_unit_route_compatibility_rn02(
                route, sim_unit, str(pred_result["nivel_riesgo"]), geo_km, road_km
            )
            if not compat.compatible:
                alerts.append(f"Simulación RN-05 en '{route['nombre']}': {compat.mensaje}")

    return FleetPredictResponse(
        id_prediccion=uuid4(),
        id_unidad=id_unidad,
        probabilidad_falla=pred_result["probabilidad_falla"],
        nivel_riesgo=pred_result["nivel_riesgo"],
        componentes_criticos=pred_result["componentes_criticos"],
        factores_explicativos_shap=pred_result["factores_explicativos_shap"],
        recomendaciones_mantenimiento=pred_result["recomendaciones_mantenimiento"],
        fecha_prediccion=datetime.now(timezone.utc),
        latencia_ms=pred_result.get("latencia_ms"),
        alertas_tecnicas=alerts,
    )


@router.post("/fleet/compatibility/check", response_model=CompatibilityResult)
def check_unit_route_compatibility(
    payload: CompatibilityCheckRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> CompatibilityResult:
    """Valida compatibilidad Unidad-Ruta aplicando disponibilidad y RN-02 (limite 50 km)."""
    route = repo.get_route(payload.id_ruta)
    if not route:
        raise HTTPException(status_code=404, detail=f"Ruta {payload.id_ruta} no encontrada.")
    unit = repo.get_unit(payload.id_unidad)
    if not unit:
        raise HTTPException(status_code=404, detail=f"Unidad {payload.id_unidad} no encontrada.")

    pred = unit.get("ultima_prediccion") or repo.get_latest_prediction(payload.id_unidad)
    if not pred:
        telemetry = unit.get("ultima_telemetria") or repo.get_latest_telemetry(payload.id_unidad)
        if not telemetry:
            raise HTTPException(status_code=400, detail="Unidad sin telemetria para evaluar RN-02.")
        pred_result = predict_unit_failure(unit, telemetry)
        pred = repo.save_prediction(payload.id_unidad, pred_result)

    nearest = repo.get_nearest_allies(
        payload.id_ruta, limit=1, solo_mecanicos=True, use_osrm=False
    )
    geo_km = float(nearest[0]["distancia_geodesica_km"]) if nearest else 999.0
    road_km = float(nearest[0]["distancia_vial_estimada_km"]) if nearest else 999.0
    compat = validate_unit_route_compatibility_rn02(
        route, unit, str(pred["nivel_riesgo"]), geo_km, road_km
    )
    compat.advertencia_operativa = _operational_warning(route, unit)

    if str(unit["estatus_disponibilidad"]) in ("Bloqueada", "Mantenimiento"):
        if compat.compatible:
            compat.compatible = False
            compat.regla_violada = "DISPONIBILIDAD"
            compat.mensaje = (
                f"Unidad {unit['numero_economico']} en estatus '{unit['estatus_disponibilidad']}': "
                "no es apta para asignarse a ruta hasta liberarse en taller."
            )
        else:
            compat.mensaje = (
                f"{compat.mensaje} Adicionalmente la unidad se encuentra en estatus "
                f"'{unit['estatus_disponibilidad']}'."
            )
    return compat


@router.get("/routes/{id_ruta}/recommended-units", response_model=list[RecommendedUnitItem])
def get_recommended_units_for_route(
    id_ruta: UUID,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[RecommendedUnitItem]:
    """Ordena la flota de mayor a menor idoneidad para la ruta (salud IA, disponibilidad, RN-02 y tipo)."""
    route = repo.get_route(id_ruta)
    if not route:
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    nearest = repo.get_nearest_allies(
        id_ruta, limit=1, solo_mecanicos=True, use_osrm=False
    )
    geo_km = float(nearest[0]["distancia_geodesica_km"]) if nearest else 999.0
    road_km = float(nearest[0]["distancia_vial_estimada_km"]) if nearest else 999.0
    evaluated_km = round(max(geo_km, road_km), 2)

    units = repo.list_units()
    ranked: list[RecommendedUnitItem] = []
    for unit in units:
        pred = unit.get("ultima_prediccion")
        prob = float(pred["probabilidad_falla"]) if pred else 0.5
        risk = str(pred["nivel_riesgo"]) if pred else "Medio"
        avail = str(unit["estatus_disponibilidad"])

        compat = validate_unit_route_compatibility_rn02(
            route, unit, risk, geo_km, road_km
        )
        blocked_avail = avail in ("Bloqueada", "Mantenimiento")
        is_compatible = compat.compatible and not blocked_avail
        op_warn = _operational_warning(route, unit)

        score = (1.0 - prob) * 60.0
        if avail == "Disponible":
            score += 22.0
        elif avail == "Asignada" and route.get("id_unidad_preasignada") == unit["id_unidad"]:
            score += 22.0
        elif avail == "Asignada":
            score += 8.0
        if op_warn is None:
            score += 18.0
        if not is_compatible:
            score = min(score, 25.0)

        if blocked_avail:
            motivo = f"No disponible ({avail})."
        elif not compat.compatible:
            motivo = f"Bloqueada por RN-02: riesgo {risk} a {evaluated_km} km (>50 km)."
        elif route.get("id_unidad_preasignada") == unit["id_unidad"]:
            motivo = f"Actualmente asignada · riesgo {risk} ({prob * 100:.0f}% falla)."
        elif avail == "Asignada":
            motivo = f"En otra ruta (reasignable) · riesgo {risk} ({prob * 100:.0f}% falla)."
        else:
            motivo = f"Óptima disponible · riesgo {risk} ({prob * 100:.0f}% falla)."

        ranked.append(
            RecommendedUnitItem(
                id_unidad=unit["id_unidad"],
                numero_economico=unit["numero_economico"],
                tipo_unidad=unit["tipo_unidad"],
                anio_modelo=int(unit["anio_modelo"]),
                estatus_disponibilidad=unit["estatus_disponibilidad"],
                nivel_riesgo=risk,  # type: ignore[arg-type]
                probabilidad_falla=round(prob, 4),
                compatible=is_compatible,
                score_recomendacion=round(score, 1),
                motivo_recomendacion=motivo,
                advertencia_operativa=op_warn,
                distancia_soporte_km=evaluated_km,
            )
        )

    ranked.sort(key=lambda x: (x.compatible, x.score_recomendacion), reverse=True)
    return ranked


@router.post("/fleet/routes/{id_ruta}/assign-unit", response_model=CompatibilityResult)
def assign_unit_to_route(
    id_ruta: UUID,
    payload: UnitAssignRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(
        require_roles(RolSistema.gestor_flota, RolSistema.direccion_comite)
    ),
) -> CompatibilityResult:
    """Asigna una unidad a una ruta bloqueando HTTP 422 si viola RN-02 o disponibilidad."""
    compat = check_unit_route_compatibility(
        CompatibilityCheckRequest(id_ruta=id_ruta, id_unidad=payload.id_unidad),
        repo=repo,
    )
    if not compat.compatible:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=compat.model_dump(mode="json"),
        )

    # Evitar doble asignacion simultanea: liberar de otras rutas
    for other_route in repo.get_routes_by_assigned_unit(payload.id_unidad):
        if other_route["id_ruta"] != id_ruta:
            repo.update_route_fields(other_route["id_ruta"], {"id_unidad_preasignada": None})

    # Liberar unidad anterior de esta ruta si cambia
    current_route = repo.get_route(id_ruta)
    if current_route:
        prev_unit_id = current_route.get("id_unidad_preasignada")
        if prev_unit_id and prev_unit_id != payload.id_unidad:
            prev_unit = repo.get_unit(prev_unit_id)
            if prev_unit and prev_unit.get("estatus_disponibilidad") == "Asignada":
                repo.update_unit_fields(prev_unit_id, {"estatus_disponibilidad": "Disponible"})

    repo.update_route_fields(id_ruta, {"id_unidad_preasignada": payload.id_unidad})
    repo.update_unit_fields(payload.id_unidad, {"estatus_disponibilidad": "Asignada"})
    return compat
