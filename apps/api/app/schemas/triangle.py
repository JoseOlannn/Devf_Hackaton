"""Esquemas Pydantic v2 para el Motor del Triangulo No Negociable (RN-01, RN-05)."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from .common import (
    EntidadEducativa,
    EstatusConvenio,
    EstatusFlujo,
    EstatusPermiso,
    NivelAlerta,
    Semaforo,
)


class PesosConfig(BaseModel):
    """Ponderaciones configurables de los pilares del Triangulo No Negociable."""

    seguridad: float = Field(default=0.35, ge=0.0, le=1.0)
    soporte_tecnico: float = Field(default=0.30, ge=0.0, le=1.0)
    institucional: float = Field(default=0.25, ge=0.0, le=1.0)
    factores_externos: float = Field(default=0.10, ge=0.0, le=1.0)

    @model_validator(mode="after")
    def validate_sum_weights(self) -> "PesosConfig":
        total = (
            self.seguridad
            + self.soporte_tecnico
            + self.institucional
            + self.factores_externos
        )
        if abs(total - 1.0) > 0.02:
            raise ValueError(
                f"La suma de pesos debe ser 1.00 (actual: {total:.2f})."
            )
        return self


class VetoDetalle(BaseModel):
    """Detalle estructurado de un veto automatico activado por RN-01."""

    regla: str
    bloqueante: str
    mensaje: str


class ChecklistSeguridadPayload(BaseModel):
    """Checklist de seguridad territorial y resguardo nocturno."""

    nivel_alerta_estatal: NivelAlerta
    tiene_patio_nocturno: bool
    tiene_muros_perimetrales: bool
    tiene_iluminacion: bool
    tiene_camaras_perimetrales: bool
    vigilancia_confirmada: bool
    apropiacion_comunitaria_score: float = Field(ge=0.0, le=100.0)
    evidencia_urls: list[str] = Field(default_factory=list)


class AliadoLocalItem(BaseModel):
    """Aliado comunitario o gubernamental vinculado al convenio."""

    nombre: str
    contacto: str = ""


class ConvenioInstitucionalPayload(BaseModel):
    """Acreditacion institucional y permisos municipales."""

    entidad_educativa: EntidadEducativa
    estatus_convenio_educativo: EstatusConvenio
    permiso_municipal_estatus: EstatusPermiso
    aliados_locales_vinculados: list[AliadoLocalItem] = Field(default_factory=list)
    fecha_vigencia: date | None = None
    documento_url: str | None = None


class TriangleEvaluateRequest(BaseModel):
    """Parametros opcionales para recalcular el Triangulo No Negociable."""

    pesos: PesosConfig = Field(default_factory=PesosConfig)
    score_soporte_tecnico_manual: float | None = Field(default=None, ge=0.0, le=100.0)
    score_factores_externos: float = Field(default=78.0, ge=0.0, le=100.0)
    conectividad_satelital_disponible: bool = True
    energia_respaldo_disponible: bool = True


class TriangleEvaluationResponse(BaseModel):
    """Resultado completo de la evaluacion del Triangulo No Negociable."""

    id_evaluacion: UUID
    id_ruta: UUID
    score_seguridad: float
    score_soporte_tecnico: float
    score_institucional: float
    score_factores_externos: float
    puntaje_global: float
    pesos_config: PesosConfig
    tiene_veto_activo: bool
    detalle_veto: list[VetoDetalle] = Field(default_factory=list)
    semaforo: Semaforo
    estatus_flujo_actual: EstatusFlujo | None = None
    alertas_tecnicas: list[str] = Field(default_factory=list)
    evaluado_por: UUID
    fecha_evaluacion: datetime
