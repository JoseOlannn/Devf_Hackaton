"""Endpoints Modulo 1: Rutas Candidatas, Aliados Operativos y Georreferenciacion."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.rbac import get_current_user, require_roles
from app.config import get_settings
from app.db.repository import DataRepository, get_repository
from app.schemas.common import RolSistema, UserContext
from app.schemas.routes import (
    AliadoCercanoItem,
    AliadoCreateRequest,
    AliadoResponse,
    RoadGeometryItem,
    RouteCreateRequest,
    RouteDetailResponse,
    RouteRankingItem,
    RouteSummary,
)
from app.services.geospatial import (
    build_route_geofence_geojson,
    fetch_road_geometries_batch,
)

router = APIRouter(tags=["Modulo 1: Rutas y Territorio"])


@router.get("/routes", response_model=list[RouteSummary])
def list_routes(
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[RouteSummary]:
    """Lista todas las rutas candidatas con su resumen de viabilidad."""
    return [RouteSummary(**r) for r in repo.list_routes()]


@router.post("/routes", response_model=RouteSummary, status_code=status.HTTP_201_CREATED)
def create_route(
    payload: RouteCreateRequest,
    repo: DataRepository = Depends(get_repository),
    user: UserContext = Depends(
        require_roles(RolSistema.planeador_rutas, RolSistema.direccion_comite)
    ),
) -> RouteSummary:
    """Da de alta una nueva ruta candidata en estatus En Evaluacion."""
    created = repo.create_route(payload.model_dump(), user.id_usuario)
    return RouteSummary(**created)


@router.get("/routes/ranking", response_model=list[RouteRankingItem])
def get_routes_ranking(
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[RouteRankingItem]:
    """Ranking automatico cruzando beneficio social/rezago vs viabilidad logistica."""
    routes = repo.list_routes()
    scored: list[dict] = []
    for r in routes:
        pop_norm = min(100.0, (float(r["poblacion_objetivo"]) / 1000.0) * 100.0)
        rezago = float(r["rezago_educativo_pct"])
        prioridad_social = round(0.55 * pop_norm + 0.45 * rezago, 2)
        viabilidad = float(r["puntaje_global"]) if r.get("puntaje_global") is not None else 45.0
        if r.get("tiene_veto_activo"):
            viabilidad = min(viabilidad, 40.0)
        combinado = round(0.55 * viabilidad + 0.45 * prioridad_social, 2)
        scored.append({
            "id_ruta": r["id_ruta"],
            "nombre": r["nombre"],
            "estado": r["estado"],
            "estatus_flujo": r["estatus_flujo"],
            "poblacion_objetivo": r["poblacion_objetivo"],
            "rezago_educativo_pct": r["rezago_educativo_pct"],
            "puntaje_viabilidad": viabilidad,
            "indice_prioridad_social": prioridad_social,
            "score_combinado": combinado,
            "semaforo": r.get("semaforo"),
            "distancia_soporte_mecanico_km": r.get("distancia_soporte_mecanico_km"),
        })

    scored.sort(key=lambda item: item["score_combinado"], reverse=True)
    return [
        RouteRankingItem(posicion=idx + 1, **item)
        for idx, item in enumerate(scored)
    ]


@router.get("/routes/{id_ruta}", response_model=RouteDetailResponse)
def get_route_detail(
    id_ruta: UUID,
    use_osrm: bool = Query(default=False),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> RouteDetailResponse:
    """Devuelve expediente completo de ruta candidata con sus 3 aliados mas cercanos."""
    bundle = repo.get_route_bundle(id_ruta, use_osrm=use_osrm)
    if not bundle:
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    route = bundle["route"]
    nearest = bundle["nearest_allies"]
    geojson = build_route_geofence_geojson(route, nearest)

    return RouteDetailResponse(
        ruta=RouteSummary(**route),
        checklist_seguridad=bundle["checklist"],
        convenio_institucional=bundle["convenio"],
        evaluacion_triangulo=bundle["evaluation"],
        aliados_cercanos=[AliadoCercanoItem(**a) for a in nearest],
        geocerca_geojson=geojson,
    )


@router.get("/routes/{id_ruta}/nearest-allies", response_model=list[AliadoCercanoItem])
def get_route_nearest_allies(
    id_ruta: UUID,
    limit: int = Query(default=3, ge=1, le=10),
    solo_mecanicos: bool = Query(default=False),
    use_osrm: bool = Query(default=True),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[AliadoCercanoItem]:
    """Calcula los N puntos de auxilio/aliados mas cercanos (PostGIS + OSRM/fallback)."""
    if not repo.get_route(id_ruta):
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")
    allies = repo.get_nearest_allies(
        id_ruta, limit=limit, solo_mecanicos=solo_mecanicos, use_osrm=use_osrm
    )
    return [AliadoCercanoItem(**a) for a in allies]


@router.get("/routes/{id_ruta}/road-geometry", response_model=list[RoadGeometryItem])
def get_route_road_geometry(
    id_ruta: UUID,
    limit: int = Query(default=3, ge=1, le=5),
    use_osrm: bool = Query(default=True),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[RoadGeometryItem]:
    """Devuelve polilineas carreteras reales [lat, lon] hacia los aliados cercanos."""
    route = repo.get_route(id_ruta)
    if not route:
        raise HTTPException(status_code=404, detail=f"Ruta {id_ruta} no encontrada.")

    allies = repo.get_nearest_allies(
        id_ruta, limit=limit, solo_mecanicos=False, use_osrm=False
    )
    if not allies:
        return []

    settings = get_settings()
    targets = [(float(a["latitud"]), float(a["longitud"])) for a in allies]
    geoms = fetch_road_geometries_batch(
        float(route["latitud"]),
        float(route["longitud"]),
        targets,
        osrm_base_url=settings.osrm_base_url,
        timeout_seconds=max(settings.osrm_timeout_seconds, 1.5),
        fallback_factor=settings.road_distance_fallback_factor,
        use_osrm=use_osrm,
    )
    items: list[RoadGeometryItem] = []
    for ally, (coords, road_km, source) in zip(allies, geoms):
        items.append(
            RoadGeometryItem(
                id_aliado=ally["id_aliado"],
                nombre=ally["nombre"],
                tipo=ally["tipo"],
                dentro_de_cobertura=bool(ally["dentro_de_cobertura"]),
                distancia_geodesica_km=float(ally["distancia_geodesica_km"]),
                distancia_vial_estimada_km=road_km,
                fuente=source,
                coordinates=coords,
            )
        )
    return items


@router.get("/allies", response_model=list[AliadoResponse])
def list_allies(
    tipo: str | None = Query(default=None),
    radio_min_km: float | None = Query(default=None, ge=0.0),
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> list[AliadoResponse]:
    """Catalogo georreferenciado de bases TRAXION y aliados operativos con filtros."""
    return [
        AliadoResponse(**a)
        for a in repo.list_allies(tipo=tipo, radio_min_km=radio_min_km)
    ]


@router.post("/allies", response_model=AliadoResponse, status_code=status.HTTP_201_CREATED)
def create_ally(
    payload: AliadoCreateRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(
        require_roles(
            RolSistema.planeador_rutas,
            RolSistema.gestor_flota,
            RolSistema.direccion_comite,
        )
    ),
) -> AliadoResponse:
    """Registra una nueva Base TRAXION o aliado operativo."""
    return AliadoResponse(**repo.create_ally(payload.model_dump()))
