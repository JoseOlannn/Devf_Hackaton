"""Endpoints Modulo 5: Handoff Digital TRAXI (RN-06), Mock TRAXI y Dashboard KPIs."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.rbac import get_current_user, require_roles
from app.config import get_settings
from app.db.repository import DataRepository, get_repository
from app.schemas.common import RolSistema, UserContext
from app.schemas.governance import (
    AuditLogEntry,
    DashboardKpisResponse,
    HandoffPayload,
    HandoffResponse,
    HandoffStatusResponse,
    TraxiMockReceipt,
)
from app.schemas.routes import RouteSummary
from app.services.handoff_service import evaluate_handoff_readiness_rn06
from app.services.triangle_engine import check_route_expiry_rn04

router = APIRouter(tags=["Modulo 5: Handoff TRAXI y KPIs"])


@router.get("/routes/{id_ruta}/handoff/status", response_model=HandoffStatusResponse)
def get_handoff_status(
    id_ruta: UUID,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(get_current_user),
) -> HandoffStatusResponse:
    """Consulta el candado RN-06 y genera vista previa si el expediente es elegible."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")
    return evaluate_handoff_readiness_rn06(repo, id_ruta, user.id_usuario)


@router.post("/traxi-mock/handoff", response_model=TraxiMockReceipt)
def receive_traxi_mock_handoff(payload: HandoffPayload) -> TraxiMockReceipt:
    """Receptor simulado de Traxi Business / Traxi Audit con folio de confirmacion."""
    folio = f"TRAXI-HO-{uuid4().hex[:8].upper()}"
    return TraxiMockReceipt(
        recibido=True,
        folio_confirmacion=folio,
        destinos=["Traxi Business", "Traxi Audit"],
        timestamp_recepcion=datetime.now(timezone.utc),
        id_ruta=UUID(payload.ruta["id_ruta"]),
        folio_pre_route=payload.folio_pre_route,
        mensaje=(
            f"Expediente '{payload.ruta['nombre']}' certificado y sincronizado en "
            "Traxi Business y Traxi Audit."
        ),
    )


@router.post("/routes/{id_ruta}/handoff", response_model=HandoffResponse)
def execute_handoff_to_traxi(
    id_ruta: UUID,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(require_roles(RolSistema.direccion_comite)),
) -> HandoffResponse:
    """RN-06: Emite el Handoff Digital hacia TRAXI solo si los 3 candados estan en verde."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    readiness = evaluate_handoff_readiness_rn06(repo, id_ruta, user.id_usuario)
    if not readiness.eligible or not readiness.preview_payload:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "regla": "RN-06",
                "mensaje": "Candado de integracion TRAXI activo; el expediente no cumple los requisitos.",
                "bloqueantes": readiness.bloqueantes,
            },
        )

    payload = readiness.preview_payload
    receipt = receive_traxi_mock_handoff(payload)

    route = repo.get_route(id_ruta)
    audit = repo.append_audit_log({
        "id_ruta": id_ruta,
        "id_unidad_asignada": route.get("id_unidad_preasignada") if route else None,
        "estado_anterior": route["estatus_flujo"] if route else "Aprobada",
        "estado_nuevo": "Aprobada",
        "motivo_categoria": "Handoff Digital TRAXI Certificado (RN-06)",
        "justificacion_detalle": (
            f"Exportacion certificada hacia Traxi Business/Audit con folio {receipt.folio_confirmacion}."
        ),
        "snapshot_puntajes": {
            "puntaje_global": payload.triangulo_no_negociable["puntaje_global"],
            "unidad": payload.unidad_asignada["numero_economico"],
            "probabilidad_falla": payload.fleetpredict_certificacion["probabilidad_falla"],
            "folio_confirmacion": receipt.folio_confirmacion,
        },
        "usuario_responsable": user.id_usuario,
        "handoff_traxi_enviado": True,
        "folio_handoff_traxi": receipt.folio_confirmacion,
    })

    return HandoffResponse(
        enviado=True,
        receipt=receipt,
        payload=payload,
        audit_entry=AuditLogEntry(**audit),
    )


@router.get("/dashboard/kpis", response_model=DashboardKpisResponse)
def get_dashboard_kpis(
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> DashboardKpisResponse:
    """Indicadores ejecutivos reactivos para el Dashboard (consulta consolidada)."""
    snapshot = repo.get_dashboard_snapshot()
    routes = snapshot["routes"]
    fleet_health = snapshot["fleet_health"]
    fallback_factor = get_settings().road_distance_fallback_factor

    status_counts: dict[str, int] = {}
    barriers: dict[str, int] = {}
    pop_total = 0
    pop_aprobadas = 0
    pop_protegida = 0
    handoff_ready = 0
    routes_compliant = 0
    routes_gt_50km = 0

    for r in routes:
        st = str(r["estatus_flujo"])
        status_counts[st] = status_counts.get(st, 0) + 1
        pop_total += int(r["poblacion_objetivo"])
        if st == "Aprobada":
            pop_aprobadas += int(r["poblacion_objetivo"])

        for veto in r.get("detalle_veto") or []:
            key = str(veto.get("bloqueante", "OTRO"))
            barriers[key] = barriers.get(key, 0) + 1

        has_veto = bool(r.get("tiene_veto_activo"))
        # Candados RN-06 + RN-04 + RN-02 calculados sin consultas N+1
        candado_1 = (not has_veto) and r.get("semaforo") == "Verde"
        is_expired, _ = check_route_expiry_rn04(r)
        candado_2 = st == "Aprobada" and bool(r.get("fecha_dictamen")) and not is_expired

        if not has_veto and not is_expired:
            routes_compliant += 1
            pop_protegida += int(r["poblacion_objetivo"])

        unit_risk = r.get("unidad_nivel_riesgo")
        geo_km = (
            float(r["distancia_soporte_mecanico_km"])
            if r.get("distancia_soporte_mecanico_km") is not None
            else 999.0
        )
        road_km = round(geo_km * fallback_factor, 2)
        if max(geo_km, road_km) > 50.0:
            routes_gt_50km += 1
        rn02_ok = not (
            str(unit_risk) in ("Alto", "Critico") and max(geo_km, road_km) > 50.0
        )
        candado_3 = bool(r.get("id_unidad_preasignada")) and bool(unit_risk) and rn02_ok

        if candado_1 and candado_2 and candado_3:
            handoff_ready += 1

    high_risk_units = int(fleet_health.get("Alto", 0)) + int(fleet_health.get("Critico", 0))
    vetoed_or_blocked_routes = sum(1 for r in routes if bool(r.get("tiene_veto_activo")))
    rescates_evitados = max(1, high_risk_units + max(routes_gt_50km, vetoed_or_blocked_routes))
    tasa_cumplimiento = round((routes_compliant / len(routes)) * 100.0, 1) if routes else 0.0

    roi_estimado = {
        "rescates_evitados_anual": rescates_evitados,
        "ahorro_preventivo_mxn": rescates_evitados * 85000,
        "beneficiarios_protegidos": pop_protegida,
        "tasa_cumplimiento_pct": tasa_cumplimiento,
    }

    return DashboardKpisResponse(
        total_rutas=len(routes),
        rutas_por_estatus=status_counts,
        poblacion_objetivo_total=pop_total,
        poblacion_rutas_aprobadas=pop_aprobadas,
        barreras_recurrentes_triangulo=barriers,
        salud_flota_distribucion=fleet_health,
        rutas_listas_handoff=handoff_ready,
        rutas_destacadas=[RouteSummary(**r) for r in routes[:5]],
        roi_estimado=roi_estimado,
    )
