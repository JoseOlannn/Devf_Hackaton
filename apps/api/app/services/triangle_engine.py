"""Motor de evaluacion del Triangulo No Negociable (RN-01, RN-04, RN-05)."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from app.db.repository import DataRepository
from app.schemas.triangle import PesosConfig, VetoDetalle


def _compute_safety_score(checklist: dict[str, Any] | None) -> float:
    if not checklist:
        return 30.0
    flags = [
        bool(checklist.get("tiene_patio_nocturno")),
        bool(checklist.get("tiene_muros_perimetrales")),
        bool(checklist.get("tiene_iluminacion")),
        bool(checklist.get("tiene_camaras_perimetrales")),
        bool(checklist.get("vigilancia_confirmada")),
    ]
    infra_score = (sum(1 for f in flags if f) / len(flags)) * 60.0
    community_score = float(checklist.get("apropiacion_comunitaria_score", 50.0)) * 0.40
    alert = checklist.get("nivel_alerta_estatal", "Bajo")
    alert_penalty = 15.0 if alert == "Alto" else (5.0 if alert == "Medio" else 0.0)
    return round(max(0.0, min(100.0, infra_score + community_score - alert_penalty)), 2)


def _compute_support_score(
    nearest_mech_km: float | None,
    has_mech_support: bool,
    conectividad: bool = True,
    energia: bool = True,
) -> float:
    if nearest_mech_km is None:
        dist_score = 15.0
    elif nearest_mech_km <= 20.0:
        dist_score = 70.0
    elif nearest_mech_km <= 35.0:
        dist_score = 62.0
    elif nearest_mech_km <= 50.0:
        dist_score = 54.0
    elif nearest_mech_km <= 75.0:
        dist_score = 40.0
    else:
        dist_score = 22.0

    cov_bonus = 10.0 if has_mech_support else 0.0
    conn_bonus = 10.0 if conectividad else 0.0
    energy_bonus = 10.0 if energia else 0.0
    return round(max(0.0, min(100.0, dist_score + cov_bonus + conn_bonus + energy_bonus)), 2)


def _compute_institutional_score(convenio: dict[str, Any] | None, tipo_operacion: str) -> float:
    if not convenio:
        return 20.0
    conv_status = convenio.get("estatus_convenio_educativo", "Pendiente")
    perm_status = convenio.get("permiso_municipal_estatus", "Pendiente")
    allies = convenio.get("aliados_locales_vinculados") or []

    conv_pts = 45.0 if conv_status == "Firmado" else (25.0 if conv_status == "En Tramite" else 5.0)
    if tipo_operacion == "corporativa" and conv_status != "Firmado":
        conv_pts = 35.0
    perm_pts = 40.0 if perm_status == "Aprobado" else (18.0 if perm_status == "En Tramite" else 5.0)
    ally_pts = min(15.0, len(allies) * 7.5 + 7.5) if allies else 5.0
    return round(max(0.0, min(100.0, conv_pts + perm_pts + ally_pts)), 2)


def evaluate_triangle_for_route(
    repo: DataRepository,
    id_ruta: UUID,
    actor_id: UUID,
    pesos: PesosConfig | None = None,
    score_soporte_manual: float | None = None,
    score_factores_externos: float = 78.0,
    conectividad: bool = True,
    energia: bool = True,
) -> tuple[dict[str, Any], list[str]]:
    """Calcula el puntaje ponderado y aplica estrictamente los 3 vetos RN-01."""
    route = repo.get_route(id_ruta)
    if not route:
        raise KeyError(f"Ruta {id_ruta} no encontrada")

    weights = pesos or PesosConfig()
    checklist = repo.get_checklist(id_ruta)
    convenio = repo.get_convenio(id_ruta)
    has_mech_support = repo.has_mechanical_support_in_coverage(id_ruta)
    nearest_mech_km = route.get("distancia_soporte_mecanico_km")

    score_seg = _compute_safety_score(checklist)
    score_sop = (
        round(score_soporte_manual, 2)
        if score_soporte_manual is not None
        else _compute_support_score(nearest_mech_km, has_mech_support, conectividad, energia)
    )
    score_inst = _compute_institutional_score(convenio, str(route["tipo_operacion"]))
    score_ext = round(score_factores_externos, 2)

    puntaje_global = round(
        score_seg * weights.seguridad
        + score_sop * weights.soporte_tecnico
        + score_inst * weights.institucional
        + score_ext * weights.factores_externos,
        2,
    )

    vetos: list[VetoDetalle] = []
    alertas: list[str] = []

    # RN-01 Bloqueante 1: Alerta estatal Alto sin patio nocturno perimetralmente seguro
    alerta_estatal = checklist.get("nivel_alerta_estatal", "Bajo") if checklist else "Alto"
    patio_seguro = bool(
        checklist
        and checklist.get("tiene_patio_nocturno")
        and checklist.get("tiene_muros_perimetrales")
        and checklist.get("tiene_iluminacion")
    )
    if alerta_estatal == "Alto" and not patio_seguro:
        vetos.append(
            VetoDetalle(
                regla="RN-01",
                bloqueante="SEGURIDAD_PATIO_ALTA_ALERTA",
                mensaje=(
                    "Veto preventivo RN-01: Localidad en alerta estatal Alto sin patio "
                    "de resguardo nocturno perimetralmente seguro (muros e iluminacion)."
                ),
            )
        )

    # RN-01 Bloqueante 2: Falta convenio firmado (educativa) o permiso municipal aprobado
    conv_firmado = bool(convenio and convenio.get("estatus_convenio_educativo") == "Firmado")
    permiso_aprobado = bool(convenio and convenio.get("permiso_municipal_estatus") == "Aprobado")
    if route["tipo_operacion"] == "educativa" and not conv_firmado:
        vetos.append(
            VetoDetalle(
                regla="RN-01",
                bloqueante="CONVENIO_EDUCATIVO_NO_FIRMADO",
                mensaje="Veto preventivo RN-01: Ruta educativa sin convenio INEA/INAEBA Firmado.",
            )
        )
    if not permiso_aprobado:
        vetos.append(
            VetoDetalle(
                regla="RN-01",
                bloqueante="PERMISO_MUNICIPAL_NO_APROBADO",
                mensaje="Veto preventivo RN-01: Falta permiso municipal de estacionamiento Aprobado.",
            )
        )

    # RN-01 Bloqueante 3: Sin Base TRAXION o Taller Mecanico en cobertura operativa
    if not has_mech_support:
        vetos.append(
            VetoDetalle(
                regla="RN-01",
                bloqueante="SIN_SOPORTE_MECANICO_EN_COBERTURA",
                mensaje="Veto preventivo RN-01: Sin Base TRAXION o Taller Mecanico dentro de su radio de cobertura.",
            )
        )

    tiene_veto = len(vetos) > 0
    if tiene_veto:
        semaforo = "Rojo"
        alertas.append(
            f"RN-01 Veto Activo ({len(vetos)} bloqueante(s)): ruta marcada No Viable (Rojo) "
            f"pese a puntaje aritmetico {puntaje_global}/100."
        )
    elif puntaje_global >= 75.0:
        semaforo = "Verde"
    elif puntaje_global >= 60.0:
        semaforo = "Amarillo"
    else:
        semaforo = "Rojo"

    if alerta_estatal == "Alto":
        alertas.append("RN-05 Alerta Seguridad: Nivel de alerta estatal Alto registrado en el expediente.")

    saved = repo.save_evaluation({
        "id_ruta": id_ruta,
        "score_seguridad": score_seg,
        "score_soporte_tecnico": score_sop,
        "score_institucional": score_inst,
        "score_factores_externos": score_ext,
        "puntaje_global": puntaje_global,
        "pesos_config": weights.model_dump(),
        "tiene_veto_activo": tiene_veto,
        "detalle_veto": [v.model_dump() for v in vetos],
        "semaforo": semaforo,
        "evaluado_por": actor_id,
    })

    # Si estaba Aprobada y aparece un veto dinamico RN-05, degradar a Condicionada
    estatus_actual = route["estatus_flujo"]
    if tiene_veto and estatus_actual == "Aprobada":
        repo.update_route_fields(id_ruta, {"estatus_flujo": "Condicionada"})
        estatus_actual = "Condicionada"
        alertas.append(
            "RN-05 Recalculo Dinamico: la ruta aprobada fue degradada a Condicionada por nuevo veto activo."
        )

    saved["estatus_flujo_actual"] = estatus_actual
    saved["alertas_tecnicas"] = alertas
    return saved, alertas


def check_route_expiry_rn04(
    route: dict[str, Any], now: datetime | None = None
) -> tuple[bool, int | None]:
    """Verifica si una ruta supera 90 dias naturales sin despliegue fisico."""
    if route.get("fecha_inicio_despliegue") is not None:
        return False, 0
    if route.get("estatus_flujo") not in ("Aprobada", "En Evaluacion"):
        return False, None
    ref_dt = route.get("fecha_dictamen") or route.get("created_at")
    if ref_dt is None:
        return False, None
    current_dt = now or datetime.now(timezone.utc)
    if ref_dt.tzinfo is None:
        ref_dt = ref_dt.replace(tzinfo=timezone.utc)
    elapsed_days = int((current_dt - ref_dt).total_seconds() // 86400)
    return elapsed_days > 90, elapsed_days
