"""Endpoints Modulo 2: Triangulo No Negociable, Seguridad y Convenios (RN-01, RN-05)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.auth.rbac import require_roles
from app.db.repository import DataRepository, get_repository
from app.schemas.common import RolSistema, UserContext
from app.schemas.triangle import (
    ChecklistSeguridadPayload,
    ConvenioInstitucionalPayload,
    TriangleEvaluateRequest,
    TriangleEvaluationResponse,
)
from app.services.triangle_engine import evaluate_triangle_for_route

router = APIRouter(tags=["Modulo 2: Triangulo No Negociable"])


@router.put(
    "/routes/{id_ruta}/security-checklist",
    response_model=TriangleEvaluationResponse,
)
def update_security_checklist(
    id_ruta: UUID,
    payload: ChecklistSeguridadPayload,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(
        require_roles(RolSistema.responsable_seguridad, RolSistema.direccion_comite)
    ),
) -> TriangleEvaluationResponse:
    """Actualiza checklist de seguridad y recalcula automaticamente el Triangulo (RN-05)."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    repo.upsert_checklist(id_ruta, payload.model_dump(mode="json"), user.id_usuario)
    evaluation, _ = evaluate_triangle_for_route(repo, id_ruta, user.id_usuario)
    return TriangleEvaluationResponse(**evaluation)


@router.put(
    "/routes/{id_ruta}/institutional",
    response_model=TriangleEvaluationResponse,
)
def update_institutional_agreement(
    id_ruta: UUID,
    payload: ConvenioInstitucionalPayload,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(
        require_roles(RolSistema.enlace_institucional, RolSistema.direccion_comite)
    ),
) -> TriangleEvaluationResponse:
    """Actualiza convenio INEA/INAEBA y permiso municipal; recalcula Triangulo (RN-05)."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    repo.upsert_convenio(id_ruta, payload.model_dump(mode="json"), user.id_usuario)
    evaluation, _ = evaluate_triangle_for_route(repo, id_ruta, user.id_usuario)
    return TriangleEvaluationResponse(**evaluation)


@router.post(
    "/routes/{id_ruta}/evaluate-triangle",
    response_model=TriangleEvaluationResponse,
)
def evaluate_triangle(
    id_ruta: UUID,
    payload: TriangleEvaluateRequest | None = None,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(
        require_roles(
            RolSistema.planeador_rutas,
            RolSistema.responsable_seguridad,
            RolSistema.enlace_institucional,
            RolSistema.direccion_comite,
        )
    ),
) -> TriangleEvaluationResponse:
    """Evalua el Triangulo No Negociable con pesos configurables y vetos RN-01."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    req = payload or TriangleEvaluateRequest()
    evaluation, _ = evaluate_triangle_for_route(
        repo=repo,
        id_ruta=id_ruta,
        actor_id=user.id_usuario,
        pesos=req.pesos,
        score_soporte_manual=req.score_soporte_tecnico_manual,
        score_factores_externos=req.score_factores_externos,
        conectividad=req.conectividad_satelital_disponible,
        energia=req.energia_respaldo_disponible,
    )
    return TriangleEvaluationResponse(**evaluation)
