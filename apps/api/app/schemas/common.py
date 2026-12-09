"""Enumeraciones estrictas alineadas a PostgreSQL 0001_extensions_and_types.sql y contexto RBAC."""

from enum import Enum
from uuid import UUID

from pydantic import BaseModel


class TipoOperacion(str, Enum):
    educativa = "educativa"
    corporativa = "corporativa"


class EstatusFlujo(str, Enum):
    en_evaluacion = "En Evaluacion"
    en_revision = "En Revision"
    aprobada = "Aprobada"
    condicionada = "Condicionada"
    rechazada = "Rechazada"
    requiere_revalidacion = "Requiere Revalidacion"


class Semaforo(str, Enum):
    verde = "Verde"
    amarillo = "Amarillo"
    rojo = "Rojo"


class NivelAlerta(str, Enum):
    bajo = "Bajo"
    medio = "Medio"
    alto = "Alto"


class EntidadEducativa(str, Enum):
    inea = "INEA"
    inaeba = "INAEBA"
    otro = "Otro"


class EstatusConvenio(str, Enum):
    pendiente = "Pendiente"
    en_tramite = "En Tramite"
    firmado = "Firmado"


class EstatusPermiso(str, Enum):
    pendiente = "Pendiente"
    en_tramite = "En Tramite"
    aprobado = "Aprobado"


class TipoAliado(str, Enum):
    base_traxion = "Base TRAXION"
    taller_mecanico = "Taller Mecanico"
    conectividad = "Conectividad"
    energia = "Energia"


class TipoUnidad(str, Enum):
    aula_movil = "Aula Movil"
    autobus = "Autobus de Transporte"


class EstatusDisponibilidad(str, Enum):
    disponible = "Disponible"
    asignada = "Asignada"
    mantenimiento = "Mantenimiento"
    bloqueada = "Bloqueada"


class NivelRiesgo(str, Enum):
    bajo = "Bajo"
    medio = "Medio"
    alto = "Alto"
    critico = "Critico"


class RolSistema(str, Enum):
    planeador_rutas = "planeador_rutas"
    responsable_seguridad = "responsable_seguridad"
    gestor_flota = "gestor_flota"
    enlace_institucional = "enlace_institucional"
    direccion_comite = "direccion_comite"


class UserContext(BaseModel):
    """Identidad autenticada y rol RBAC activo."""

    id_usuario: UUID
    email: str
    nombre_completo: str
    rol: RolSistema
