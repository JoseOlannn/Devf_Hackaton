"""Esquemas Pydantic v2 para Gobernanza (RN-03/04), Comparador, Handoff TRAXI (RN-06) y KPIs."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from .common import EstatusFlujo, NivelRiesgo, Semaforo
from .routes import RouteSummary


class DictamenRequest(BaseModel):
    """Solicitud de dictaminacion colegiada con justificacion obligatoria (RN-03)."""

    nuevo_estatus: EstatusFlujo
    motivo_categoria: str = Field(min_length=3, max_length=120)
    justificacion_detalle: str = Field(min_length=10, max_length=2000)

    @field_validator("justificacion_detalle")
    @classmethod
    def validate_non_blank_justification(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise ValueError(
                "RN-03: justificacion_detalle es obligatoria y no puede estar vacia."
            )
        return cleaned


class AuditLogEntry(BaseModel):
    """Registro inmutable de bitacora_decision."""

    id_bitacora: UUID
    id_ruta: UUID
    id_unidad_asignada: UUID | None = None
    estado_anterior: EstatusFlujo | None = None
    estado_nuevo: EstatusFlujo
    motivo_categoria: str
    justificacion_detalle: str
    snapshot_puntajes: dict[str, Any]
    usuario_responsable: UUID
    usuario_nombre: str | None = None
    timestamp: datetime
    handoff_traxi_enviado: bool
    folio_handoff_traxi: str | None = None


class ExpiredRouteItem(BaseModel):
    """Ruta degradada por superar 90 dias sin despliegue fisico (RN-04)."""

    id_ruta: UUID
    nombre: str
    dias_transcurridos: int
    estado_anterior: EstatusFlujo


class ExpiryCheckResponse(BaseModel):
    """Resultado de ejecucion de regla RN-04."""

    total_degradadas: int
    rutas_degradadas: list[ExpiredRouteItem] = Field(default_factory=list)


class CompareItem(BaseModel):
    """Metricas comparativas de una ruta candidata."""

    id_ruta: UUID
    nombre: str
    estado: str
    tipo_operacion: str
    estatus_flujo: EstatusFlujo
    puntaje_global: float | None = None
    score_seguridad: float | None = None
    score_soporte_tecnico: float | None = None
    score_institucional: float | None = None
    semaforo: Semaforo | None = None
    tiene_veto_activo: bool = False
    distancia_soporte_mecanico_km: float | None = None
    poblacion_objetivo: int
    rezago_educativo_pct: float
    unidad_numero_economico: str | None = None
    unidad_nivel_riesgo: NivelRiesgo | None = None
    unidad_probabilidad_falla: float | None = None


class CompareRoutesResponse(BaseModel):
    """Comparador multicriterio de hasta 4 rutas."""

    total: int
    rutas: list[CompareItem]


class HandoffPayload(BaseModel):
    """Contrato JSON OpenAPI certificado para entrega a Traxi Business / Audit."""

    schema_version: str = "1.0.0"
    folio_pre_route: str
    fecha_emision: datetime
    ruta: dict[str, Any]
    geocerca_geojson: dict[str, Any]
    triangulo_no_negociable: dict[str, Any]
    patio_pernocta_seguro: dict[str, Any]
    unidad_asignada: dict[str, Any]
    fleetpredict_certificacion: dict[str, Any]
    contactos_gubernamentales: dict[str, Any]
    auditoria_dictamen: dict[str, Any]


class HandoffStatusResponse(BaseModel):
    """Estado de candado RN-06 previo a emision de handoff hacia TRAXI."""

    id_ruta: UUID
    eligible: bool
    estatus_flujo: EstatusFlujo
    dias_vigencia_restantes: int | None = None
    bloqueantes: list[str] = Field(default_factory=list)
    preview_payload: HandoffPayload | None = None


class TraxiMockReceipt(BaseModel):
    """Confirmacion devuelta por el receptor mock de Traxi Business / Audit."""

    recibido: bool = True
    folio_confirmacion: str
    destinos: list[str] = Field(default_factory=lambda: ["Traxi Business", "Traxi Audit"])
    timestamp_recepcion: datetime
    id_ruta: UUID
    folio_pre_route: str
    mensaje: str


class HandoffResponse(BaseModel):
    """Respuesta completa de emision de Handoff digital."""

    enviado: bool
    receipt: TraxiMockReceipt
    payload: HandoffPayload
    audit_entry: AuditLogEntry


class DashboardKpisResponse(BaseModel):
    """Indicadores ejecutivos reactivos del Dashboard."""

    total_rutas: int
    rutas_por_estatus: dict[str, int]
    poblacion_objetivo_total: int
    poblacion_rutas_aprobadas: int
    barreras_recurrentes_triangulo: dict[str, int]
    salud_flota_distribucion: dict[str, int]
    rutas_listas_handoff: int
    rutas_destacadas: list[RouteSummary]
    roi_estimado: dict[str, Any] = Field(default_factory=dict)
