"""Esquemas Pydantic v2 para Telemetria OBD-II, FleetPredict (XGBoost+SHAP) y RN-02."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from .common import EstatusDisponibilidad, NivelRiesgo, TipoUnidad


class DtcCodeItem(BaseModel):
    """Codigo de falla automotriz bajo taxonomia OBD-II SAE J2012."""

    codigo: str = Field(min_length=4, max_length=8)
    severidad: Literal["baja", "media", "alta", "critica"] = "media"
    subsistema: Literal[
        "frenos",
        "inyeccion",
        "generador_electrico",
        "enfriamiento",
        "general",
    ] = "general"
    descripcion: str | None = None


class TelemetryIngestRequest(BaseModel):
    """Ingesta manual o por JSON de telemetria OBD-II de una unidad."""

    temperatura_motor_c: float = Field(ge=-20.0, le=160.0)
    consumo_combustible_km_l: float = Field(gt=0.1, le=25.0)
    codigos_dtc_obd: list[DtcCodeItem] = Field(default_factory=list)
    dias_desde_ultimo_mantenimiento: int = Field(ge=0, le=3650)
    fallas_previas_12m: int = Field(ge=0, le=100)
    kilometraje_actual: int | None = Field(default=None, ge=0)
    horas_operacion_total: int | None = Field(default=None, ge=0)


class TelemetryRecord(BaseModel):
    """Lectura OBD-II persistida."""

    id_lectura: UUID
    id_unidad: UUID
    fecha_lectura: datetime
    temperatura_motor_c: float
    consumo_combustible_km_l: float
    codigos_dtc_obd: list[DtcCodeItem] = Field(default_factory=list)
    dias_desde_ultimo_mantenimiento: int
    fallas_previas_12m: int


class ShapFactor(BaseModel):
    """Contribucion SHAP explicativa de una variable predictiva."""

    feature: str
    etiqueta: str | None = None
    valor_actual: float | int | str | None = None
    impacto_shap: float


class WorkOrderItem(BaseModel):
    """Orden de servicio preventivo ordenada por severidad."""

    prioridad: Literal["critica", "alta", "media", "baja"] = "media"
    subsistema: str = "general"
    orden: str


class FleetPredictResponse(BaseModel):
    """Salida de inferencia FleetPredict (XGBoost + SHAP)."""

    id_prediccion: UUID
    id_unidad: UUID
    probabilidad_falla: float = Field(ge=0.0, le=1.0)
    nivel_riesgo: NivelRiesgo
    componentes_criticos: dict[str, float]
    factores_explicativos_shap: list[ShapFactor]
    recomendaciones_mantenimiento: list[WorkOrderItem]
    fecha_prediccion: datetime
    latencia_ms: float | None = None
    alertas_tecnicas: list[str] = Field(default_factory=list)


class FleetUnitDetail(BaseModel):
    """Unidad de flota con su ultima lectura OBD-II y prediccion."""

    id_unidad: UUID
    numero_economico: str
    tipo_unidad: TipoUnidad
    anio_modelo: int
    kilometraje_actual: int
    horas_operacion_total: int
    estatus_disponibilidad: EstatusDisponibilidad
    ultima_telemetria: TelemetryRecord | None = None
    ultima_prediccion: FleetPredictResponse | None = None


class CompatibilityCheckRequest(BaseModel):
    """Solicitud de validacion Unidad-Ruta (RN-02)."""

    id_ruta: UUID
    id_unidad: UUID


class CompatibilityResult(BaseModel):
    """Resultado de validacion de compatibilidad mecanica Unidad-Ruta."""

    id_ruta: UUID
    id_unidad: UUID
    numero_economico: str
    nivel_riesgo_unidad: NivelRiesgo
    distancia_geodesica_km: float
    distancia_vial_km: float
    distancia_evaluada_km: float
    limite_rn02_km: float = 50.0
    compatible: bool
    regla_violada: str | None = None
    mensaje: str
    advertencia_operativa: str | None = None


class UnitAssignRequest(BaseModel):
    """Asignacion de unidad a una ruta candidata."""

    id_unidad: UUID


class RecommendedUnitItem(BaseModel):
    """Unidad recomendada para una ruta combinando salud IA, RN-02 y disponibilidad."""

    id_unidad: UUID
    numero_economico: str
    tipo_unidad: TipoUnidad
    anio_modelo: int
    estatus_disponibilidad: EstatusDisponibilidad
    nivel_riesgo: NivelRiesgo
    probabilidad_falla: float
    compatible: bool
    score_recomendacion: float
    motivo_recomendacion: str
    advertencia_operativa: str | None = None
    distancia_soporte_km: float
