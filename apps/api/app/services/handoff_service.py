"""Servicio de validacion RN-06 y construccion de paquete Handoff Digital TRAXI."""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from app.db.repository import DataRepository
from app.schemas.governance import HandoffPayload, HandoffStatusResponse
from app.services.fleet_ml import validate_unit_route_compatibility_rn02
from app.services.geospatial import build_route_geofence_geojson
from app.services.triangle_engine import check_route_expiry_rn04


def evaluate_handoff_readiness_rn06(
    repo: DataRepository, id_ruta: UUID, actor_id: UUID
) -> HandoffStatusResponse:
    """Evalua simultaneamente los 3 candados RN-06 y vigencia RN-04."""
    bundle = repo.get_route_bundle(id_ruta, use_osrm=False)
    if not bundle:
        raise KeyError(f"Ruta {id_ruta} no encontrada")

    route = bundle["route"]
    # Verificar vigencia de 90 dias antes de emitir handoff (RN-04)
    is_expired, elapsed_days = check_route_expiry_rn04(route)
    if is_expired:
        repo.enforce_expiry_90_days(actor_id)
        bundle = repo.get_route_bundle(id_ruta, use_osrm=False) or bundle
        route = bundle["route"]

    bloqueantes: list[str] = []
    evaluation = bundle["evaluation"]
    checklist = bundle["checklist"]
    convenio = bundle["convenio"]

    # Candado 1: Triangulo No Negociable en Verde sin vetos activos
    if not evaluation:
        bloqueantes.append("RN-06(1): El expediente no cuenta con evaluacion del Triangulo No Negociable.")
    else:
        if evaluation.get("tiene_veto_activo"):
            bloqueantes.append("RN-06(1): Existe un veto preventivo RN-01 activo en el Triangulo.")
        if evaluation.get("semaforo") != "Verde":
            bloqueantes.append(
                f"RN-06(1): Semaforo del Triangulo en '{evaluation.get('semaforo')}' (requiere 'Verde')."
            )

    # Candado 2: Dictamen Aprobada vigente (< 90 dias)
    dias_restantes: int | None = None
    if route["estatus_flujo"] != "Aprobada":
        bloqueantes.append(
            f"RN-06(2): El estatus del expediente es '{route['estatus_flujo']}' (requiere 'Aprobada')."
        )
    elif route.get("fecha_dictamen"):
        ref_dt = route["fecha_dictamen"]
        if ref_dt.tzinfo is None:
            ref_dt = ref_dt.replace(tzinfo=timezone.utc)
        elapsed = int((datetime.now(timezone.utc) - ref_dt).total_seconds() // 86400)
        dias_restantes = max(0, 90 - elapsed)
        if elapsed > 90:
            bloqueantes.append("RN-06(2) / RN-04: Dictamen expirado (> 90 dias naturales).")
    else:
        bloqueantes.append("RN-06(2): Falta fecha_dictamen de aprobacion.")

    # Candado 3: Unidad asignada validada por FleetPredict cumpliendo RN-02
    unit = None
    pred = None
    unit_id = route.get("id_unidad_preasignada")
    nearest_allies = bundle["nearest_allies"]
    mech_allies = [
        a for a in nearest_allies if a["tipo"] in ("Base TRAXION", "Taller Mecanico")
    ]
    geo_km = float(mech_allies[0]["distancia_geodesica_km"]) if mech_allies else 999.0
    road_km = float(mech_allies[0]["distancia_vial_estimada_km"]) if mech_allies else 999.0

    if not unit_id:
        bloqueantes.append("RN-06(3): No hay unidad de flota asignada al expediente.")
    else:
        unit = repo.get_unit(unit_id)
        pred = repo.get_latest_prediction(unit_id) if unit else None
        if not unit or not pred:
            bloqueantes.append("RN-06(3): La unidad asignada no cuenta con evaluacion FleetPredict.")
        else:
            compat = validate_unit_route_compatibility_rn02(
                route, unit, str(pred["nivel_riesgo"]), geo_km, road_km
            )
            if not compat.compatible:
                bloqueantes.append(f"RN-06(3) / RN-02: {compat.mensaje}")

    eligible = len(bloqueantes) == 0
    preview: HandoffPayload | None = None
    if eligible and evaluation and unit and pred:
        audit_entries = repo.get_audit_log(id_ruta)
        latest_audit = audit_entries[0] if audit_entries else None
        preview = build_traxi_handoff_payload(
            route=route,
            evaluation=evaluation,
            checklist=checklist or {},
            convenio=convenio or {},
            unit=unit,
            prediction=pred,
            nearest_allies=nearest_allies,
            distancia_soporte_km=geo_km,
            dias_vigencia_restantes=dias_restantes or 90,
            latest_audit=latest_audit,
        )

    return HandoffStatusResponse(
        id_ruta=id_ruta,
        eligible=eligible,
        estatus_flujo=route["estatus_flujo"],
        dias_vigencia_restantes=dias_restantes,
        bloqueantes=bloqueantes,
        preview_payload=preview,
    )


def build_traxi_handoff_payload(
    route: dict[str, Any],
    evaluation: dict[str, Any],
    checklist: dict[str, Any],
    convenio: dict[str, Any],
    unit: dict[str, Any],
    prediction: dict[str, Any],
    nearest_allies: list[dict[str, Any]],
    distancia_soporte_km: float,
    dias_vigencia_restantes: int,
    latest_audit: dict[str, Any] | None,
) -> HandoffPayload:
    """Construye el JSON OpenAPI certificado para Traxi Business y Traxi Audit."""
    now = datetime.now(timezone.utc)
    folio_pre = f"PRE-{str(route['id_ruta'])[:8].upper()}"

    return HandoffPayload(
        schema_version="1.0.0",
        folio_pre_route=folio_pre,
        fecha_emision=now,
        ruta={
            "id_ruta": str(route["id_ruta"]),
            "nombre": route["nombre"],
            "tipo_operacion": str(route["tipo_operacion"]),
            "estado": route["estado"],
            "municipio": route["municipio"],
            "localidad": route["localidad"],
            "poblacion_objetivo": int(route["poblacion_objetivo"]),
            "rezago_educativo_pct": float(route["rezago_educativo_pct"]),
            "duracion_meses": int(route["duracion_meses"]),
        },
        geocerca_geojson=build_route_geofence_geojson(route, nearest_allies),
        triangulo_no_negociable={
            "puntaje_global": float(route.get("puntaje_global") or evaluation["puntaje_global"]),
            "score_seguridad": float(evaluation["score_seguridad"]),
            "score_soporte_tecnico": float(evaluation["score_soporte_tecnico"]),
            "score_institucional": float(evaluation["score_institucional"]),
            "score_factores_externos": float(evaluation["score_factores_externos"]),
            "semaforo": str(evaluation["semaforo"]),
            "tiene_veto_activo": bool(evaluation["tiene_veto_activo"]),
        },
        patio_pernocta_seguro={
            "nivel_alerta_estatal": str(checklist.get("nivel_alerta_estatal", "Bajo")),
            "tiene_patio_nocturno": bool(checklist.get("tiene_patio_nocturno", False)),
            "tiene_muros_perimetrales": bool(checklist.get("tiene_muros_perimetrales", False)),
            "tiene_iluminacion": bool(checklist.get("tiene_iluminacion", False)),
            "tiene_camaras_perimetrales": bool(checklist.get("tiene_camaras_perimetrales", False)),
            "vigilancia_confirmada": bool(checklist.get("vigilancia_confirmada", False)),
            "evidencia_urls": checklist.get("evidencia_urls", []),
        },
        unidad_asignada={
            "id_unidad": str(unit["id_unidad"]),
            "numero_economico": unit["numero_economico"],
            "tipo_unidad": str(unit["tipo_unidad"]),
            "anio_modelo": int(unit["anio_modelo"]),
            "kilometraje_actual": int(unit["kilometraje_actual"]),
        },
        fleetpredict_certificacion={
            "probabilidad_falla": float(prediction["probabilidad_falla"]),
            "nivel_riesgo": str(prediction["nivel_riesgo"]),
            "distancia_soporte_mecanico_km": round(distancia_soporte_km, 2),
            "cumple_rn02": True,
        },
        contactos_gubernamentales={
            "entidad_educativa": str(convenio.get("entidad_educativa", "INEA")),
            "estatus_convenio_educativo": str(convenio.get("estatus_convenio_educativo", "Pendiente")),
            "permiso_municipal_estatus": str(convenio.get("permiso_municipal_estatus", "Pendiente")),
            "aliados_locales_vinculados": convenio.get("aliados_locales_vinculados", []),
        },
        auditoria_dictamen={
            "id_bitacora": str(latest_audit["id_bitacora"]) if latest_audit else str(route["id_ruta"]),
            "estatus_flujo": str(route["estatus_flujo"]),
            "fecha_dictamen": (
                route["fecha_dictamen"].isoformat()
                if hasattr(route.get("fecha_dictamen"), "isoformat")
                else str(route.get("fecha_dictamen") or now.isoformat())
            ),
            "dias_vigencia_restantes": max(1, min(90, dias_vigencia_restantes)),
            "usuario_responsable": (
                latest_audit.get("usuario_nombre") or str(latest_audit.get("usuario_responsable"))
                if latest_audit
                else "Comite Aprobador"
            ),
            "justificacion_detalle": (
                latest_audit["justificacion_detalle"]
                if latest_audit
                else "Ruta certificada por Comite Aprobador."
            ),
        },
    )
