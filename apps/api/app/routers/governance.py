"""Endpoints Modulo 4: Dictaminacion RN-03, Vigencia RN-04, Bitacora y Comparador."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.rbac import get_current_user, require_roles
from app.db.repository import DataRepository, get_repository
from app.schemas.common import EstatusFlujo, RolSistema, UserContext
from app.schemas.governance import (
    AuditLogEntry,
    CompareItem,
    CompareRoutesResponse,
    DictamenRequest,
    ExpiredRouteItem,
    ExpiryCheckResponse,
)

router = APIRouter(tags=["Modulo 4: Gobernanza y Comparador"])


@router.get("/routes/compare", response_model=CompareRoutesResponse)
def compare_routes(
    ids: str = Query(
        ...,
        description="Lista de hasta 4 UUIDs separados por coma",
    ),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> CompareRoutesResponse:
    """Comparador multicriterio lado a lado de hasta 4 rutas candidatas."""
    raw_ids = [item.strip() for item in ids.split(",") if item.strip()]
    if not raw_ids or len(raw_ids) > 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El comparador acepta entre 1 y 4 rutas simultaneas.",
        )

    parsed_ids: list[UUID] = []
    for raw in raw_ids:
        try:
            parsed_ids.append(UUID(raw))
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"UUID invalido en comparador: '{raw}'.",
            ) from exc

    try:
        rows = repo.get_routes_for_comparison(parsed_ids)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc).strip("'\"")) from exc

    items = [CompareItem(**row) for row in rows]
    return CompareRoutesResponse(total=len(items), rutas=items)


@router.post("/routes/enforce-expiry", response_model=ExpiryCheckResponse)
def enforce_90_day_expiry(
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(
        require_roles(RolSistema.direccion_comite, RolSistema.planeador_rutas)
    ),
) -> ExpiryCheckResponse:
    """RN-04: Degrada rutas con >90 dias sin despliegue a Requiere Revalidacion."""
    degraded = repo.enforce_expiry_90_days(user.id_usuario)
    return ExpiryCheckResponse(
        total_degradadas=len(degraded),
        rutas_degradadas=[ExpiredRouteItem(**row) for row in degraded],
    )


@router.post("/routes/{id_ruta}/dictamen", response_model=AuditLogEntry)
def submit_route_dictamen(
    id_ruta: UUID,
    payload: DictamenRequest,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(require_roles(RolSistema.direccion_comite)),
) -> AuditLogEntry:
    """RN-03: Emite dictamen colegiado con justificacion obligatoria y bitacora inmutable."""
    route = repo.get_route(id_ruta)
    if not route:
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    latest_eval = repo.get_latest_evaluation(id_ruta)
    if payload.nuevo_estatus == EstatusFlujo.aprobada:
        if not latest_eval or latest_eval.get("tiene_veto_activo") or latest_eval.get("semaforo") != "Verde":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "RN-01 / RN-06: No se puede dictaminar 'Aprobada' una ruta con veto activo "
                    "o semaforo distinto a Verde."
                ),
            )

    prev_status = route["estatus_flujo"]
    now = datetime.now(timezone.utc)
    update_data: dict = {"estatus_flujo": payload.nuevo_estatus.value}
    if payload.nuevo_estatus in (
        EstatusFlujo.aprobada,
        EstatusFlujo.condicionada,
        EstatusFlujo.rechazada,
    ):
        update_data["fecha_dictamen"] = now

    repo.update_route_fields(id_ruta, update_data)

    snapshot = {
        "puntaje_global": route.get("puntaje_global"),
        "score_seguridad": latest_eval.get("score_seguridad") if latest_eval else None,
        "score_soporte_tecnico": latest_eval.get("score_soporte_tecnico") if latest_eval else None,
        "score_institucional": latest_eval.get("score_institucional") if latest_eval else None,
        "semaforo": latest_eval.get("semaforo") if latest_eval else None,
        "tiene_veto_activo": latest_eval.get("tiene_veto_activo") if latest_eval else False,
        "distancia_soporte_mecanico_km": route.get("distancia_soporte_mecanico_km"),
        "unidad_preasignada": route.get("unidad_numero_economico"),
    }

    entry = repo.append_audit_log({
        "id_ruta": id_ruta,
        "id_unidad_asignada": route.get("id_unidad_preasignada"),
        "estado_anterior": prev_status,
        "estado_nuevo": payload.nuevo_estatus.value,
        "motivo_categoria": payload.motivo_categoria,
        "justificacion_detalle": payload.justificacion_detalle,
        "snapshot_puntajes": snapshot,
        "usuario_responsable": user.id_usuario,
        "handoff_traxi_enviado": False,
        "folio_handoff_traxi": None,
    })
    return AuditLogEntry(**entry)


@router.get("/routes/{id_ruta}/audit-log", response_model=list[AuditLogEntry])
def get_route_audit_log(
    id_ruta: UUID,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[AuditLogEntry]:
    """Devuelve la linea de tiempo inmutable de decisiones (bitacora_decision)."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")
    return [AuditLogEntry(**item) for item in repo.get_audit_log(id_ruta)]
