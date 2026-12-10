"""Esquemas Pydantic v2 para Rutas Candidatas y Aliados de Soporte."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from .common import (
    EstatusFlujo,
    NivelRiesgo,
    Semaforo,
    TipoAliado,
    TipoOperacion,
)
from .triangle import (
    ChecklistSeguridadPayload,
    ConvenioInstitucionalPayload,
    TriangleEvaluationResponse,
)


class RouteCreateRequest(BaseModel):
    """Alta de nueva ruta candidata con coordenadas WGS84 y contexto social."""

    nombre: str = Field(min_length=3, max_length=160)
    tipo_operacion: TipoOperacion
    estado: str = Field(min_length=2, max_length=80)
    municipio: str = Field(min_length=2, max_length=100)
    localidad: str = Field(min_length=2, max_length=120)
    latitud: float = Field(ge=-90.0, le=90.0)
    longitud: float = Field(ge=-180.0, le=180.0)
    poblacion_objetivo: int = Field(gt=0)
    rezago_educativo_pct: float = Field(ge=0.0, le=100.0)
    duracion_meses: int = Field(gt=0, le=120)


class AliadoCreateRequest(BaseModel):
    """Alta de Base TRAXION o aliado operativo."""

    nombre: str = Field(min_length=3, max_length=160)
    tipo: TipoAliado
    latitud: float = Field(ge=-90.0, le=90.0)
    longitud: float = Field(ge=-180.0, le=180.0)
    radio_cobertura_km: float = Field(gt=0.0, le=500.0)
    capacidades: dict[str, Any] = Field(default_factory=dict)
    contacto: str = Field(min_length=3, max_length=200)


class AliadoResponse(BaseModel):
    """Aliado de soporte georreferenciado."""

    id_aliado: UUID
    nombre: str
    tipo: TipoAliado
    latitud: float
    longitud: float
    radio_cobertura_km: float
    capacidades: dict[str, Any] = Field(default_factory=dict)
    contacto: str
    activo: bool = True


class AliadoCercanoItem(BaseModel):
    """Resultado geoespacial KNN de un aliado respecto a una ruta."""

    id_aliado: UUID
    nombre: str
    tipo: TipoAliado
    radio_cobertura_km: float
    distancia_geodesica_km: float
    distancia_vial_estimada_km: float
    fuente_distancia: str = "geodesic_fallback"
    dentro_de_cobertura: bool
    latitud: float
    longitud: float
    contacto: str


class RouteSummary(BaseModel):
    """Vista resumida de ruta candidata para listados, dashboard y mapa."""

    id_ruta: UUID
    nombre: str
    tipo_operacion: TipoOperacion
    estado: str
    municipio: str
    localidad: str
    latitud: float
    longitud: float
    poblacion_objetivo: int
    rezago_educativo_pct: float
    duracion_meses: int
    estatus_flujo: EstatusFlujo
    puntaje_global: float | None = None
    semaforo: Semaforo | None = None
    tiene_veto_activo: bool = False
    distancia_soporte_mecanico_km: float | None = None
    soporte_mecanico_en_cobertura: bool = False
    id_unidad_preasignada: UUID | None = None
    unidad_numero_economico: str | None = None
    unidad_nivel_riesgo: NivelRiesgo | None = None
    fecha_dictamen: datetime | None = None
    fecha_inicio_despliegue: datetime | None = None
    created_at: datetime


class RouteDetailResponse(BaseModel):
    """Expediente completo de ruta candidata con sus pilares y 3 aliados cercanos."""

    ruta: RouteSummary
    checklist_seguridad: ChecklistSeguridadPayload | None = None
    convenio_institucional: ConvenioInstitucionalPayload | None = None
    evaluacion_triangulo: TriangleEvaluationResponse | None = None
    aliados_cercanos: list[AliadoCercanoItem] = Field(default_factory=list)
    geocerca_geojson: dict[str, Any] = Field(default_factory=dict)


class RouteRankingItem(BaseModel):
    """Ranking multicriterio cruzando beneficio social vs viabilidad logistica."""

    posicion: int
    id_ruta: UUID
    nombre: str
    estado: str
    estatus_flujo: EstatusFlujo
    poblacion_objetivo: int
    rezago_educativo_pct: float
    puntaje_viabilidad: float
    indice_prioridad_social: float
    score_combinado: float
    semaforo: Semaforo | None = None
    distancia_soporte_mecanico_km: float | None = None


class RoadGeometryItem(BaseModel):
    """Geometria vial [lat, lon] desde la ruta candidata hacia un aliado cercano."""

    id_aliado: UUID
    nombre: str
    tipo: TipoAliado
    dentro_de_cobertura: bool
    distancia_geodesica_km: float
    distancia_vial_estimada_km: float
    fuente: str
    coordinates: list[list[float]]
