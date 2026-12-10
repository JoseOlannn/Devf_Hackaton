"""Endpoint Routix Copilot: asistente IA con Gemini API opcional y fallback determinístico en vivo."""

import json
import time
from typing import Any

import httpx
from fastapi import APIRouter, Depends

from app.auth.rbac import get_current_user
from app.config import get_settings
from app.db.repository import DataRepository, get_repository
from app.schemas.common import UserContext
from app.schemas.copilot import (
    CopilotAction,
    CopilotAskRequest,
    CopilotAskResponse,
    CopilotStatusResponse,
)
from app.services.triangle_engine import check_route_expiry_rn04

router = APIRouter(prefix="/copilot", tags=["Copiloto IA"])

_GEMINI_SYSTEM_PROMPT = (
    "Eres Routix Copilot, asistente experto de Grupo TRAXION y Fundación TRAXION "
    "(plataforma TRAXI Pre-Route + FleetPredict). Responde SIEMPRE en español, de forma "
    "clara y concisa (máximo 6 líneas o bullets cortos), basándote ÚNICAMENTE en el JSON "
    "operativo en vivo proporcionado. Nunca inventes cifras, folios, rutas ni reglas. "
    "Reglas oficiales exactas: "
    "RN-01 = Veto preventivo del Triángulo (patio en alerta Alto, convenio INEA/INAEBA, permiso municipal o soporte mecánico); "
    "RN-02 = Bloqueo mecánico de unidades Alto/Crítico en rutas >50 km; "
    "RN-03 = Bitácora inmutable obligatoria de dictámenes; "
    "RN-04 = Caducidad >90 días sin despliegue (Requiere Revalidación); "
    "RN-05 = Recálculo automático ante alerta estatal Alto o código DTC crítico; "
    "RN-06 = Candado triple obligatorio para emitir Handoff Digital TRAXI."
)


def _has_gemini_key() -> tuple[bool, str]:
    settings = get_settings()
    key = (settings.gemini_api_key or "").strip()
    return bool(key), settings.gemini_model.strip() or "gemini-2.5-flash"


def _build_live_context(repo: DataRepository) -> dict[str, Any]:
    """Construye un snapshot operativo compacto desde PostgreSQL/InMemory + ROI."""
    snapshot = repo.get_dashboard_snapshot()
    routes = snapshot["routes"]
    units = repo.list_units()
    fleet_health = snapshot["fleet_health"]
    fallback_factor = get_settings().road_distance_fallback_factor

    pop_total = 0
    pop_protegida = 0
    handoff_ready = 0
    routes_compliant = 0
    routes_gt_50km = 0
    vetoed_count = 0
    expired_routes: list[str] = []
    routes_summary: list[dict[str, Any]] = []

    for r in routes:
        pop = int(r["poblacion_objetivo"])
        pop_total += pop
        st = str(r["estatus_flujo"])
        has_veto = bool(r.get("tiene_veto_activo"))
        if has_veto:
            vetoed_count += 1

        is_expired, days_elapsed = check_route_expiry_rn04(r)
        if is_expired or st == "Requiere Revalidacion":
            expired_routes.append(str(r["nombre"]))

        if not has_veto and not is_expired:
            routes_compliant += 1
            pop_protegida += pop

        geo_km = (
            float(r["distancia_soporte_mecanico_km"])
            if r.get("distancia_soporte_mecanico_km") is not None
            else 999.0
        )
        road_km = round(geo_km * fallback_factor, 2)
        if max(geo_km, road_km) > 50.0:
            routes_gt_50km += 1

        unit_risk = r.get("unidad_nivel_riesgo")
        rn02_ok = not (
            str(unit_risk) in ("Alto", "Critico") and max(geo_km, road_km) > 50.0
        )
        candado_1 = (not has_veto) and r.get("semaforo") == "Verde"
        candado_2 = st == "Aprobada" and bool(r.get("fecha_dictamen")) and not is_expired
        candado_3 = bool(r.get("id_unidad_preasignada")) and bool(unit_risk) and rn02_ok
        if candado_1 and candado_2 and candado_3:
            handoff_ready += 1

        vetos = [
            f"[{v.get('regla', 'RN-01')}] {v.get('bloqueante')}: {v.get('mensaje') or v.get('motivo') or ''}".strip()
            for v in (r.get("detalle_veto") or [])
        ]
        routes_summary.append({
            "id_ruta": str(r["id_ruta"]),
            "nombre": r["nombre"],
            "ubicacion": f"{r['municipio']}, {r['estado']}",
            "tipo_operacion": r["tipo_operacion"],
            "poblacion_objetivo": pop,
            "estatus_flujo": st,
            "puntaje_global": r.get("puntaje_global"),
            "semaforo": r.get("semaforo"),
            "tiene_veto_activo": has_veto,
            "vetos": vetos,
            "distancia_soporte_geodesica_km": round(geo_km, 2),
            "distancia_soporte_vial_km": road_km,
            "unidad_asignada": r.get("unidad_numero_economico"),
            "unidad_nivel_riesgo": unit_risk,
            "caducada_rn04": is_expired,
            "dias_sin_despliegue": days_elapsed,
            "lista_handoff_rn06": candado_1 and candado_2 and candado_3,
        })

    high_risk_units = int(fleet_health.get("Alto", 0)) + int(fleet_health.get("Critico", 0))
    rescates_evitados = max(1, high_risk_units + max(routes_gt_50km, vetoed_count))
    ahorro_mxn = rescates_evitados * 85000
    tasa_cumplimiento = round((routes_compliant / len(routes)) * 100.0, 1) if routes else 0.0

    units_summary: list[dict[str, Any]] = []
    for u in units:
        pred = u.get("ultima_prediccion") or {}
        tel = u.get("ultima_telemetria") or {}
        units_summary.append({
            "id_unidad": str(u["id_unidad"]),
            "numero_economico": u["numero_economico"],
            "tipo_unidad": u["tipo_unidad"],
            "kilometraje_actual": u["kilometraje_actual"],
            "estatus_disponibilidad": u["estatus_disponibilidad"],
            "probabilidad_falla": pred.get("probabilidad_falla"),
            "nivel_riesgo": pred.get("nivel_riesgo"),
            "temperatura_motor_c": tel.get("temperatura_motor_c"),
            "codigos_dtc": [d.get("codigo") for d in (tel.get("codigos_dtc_obd") or [])],
        })

    return {
        "kpis": {
            "total_rutas": len(routes),
            "poblacion_objetivo_total": pop_total,
            "rutas_listas_handoff_rn06": handoff_ready,
            "unidades_riesgo_alto_critico": high_risk_units,
            "rescates_evitados_anual": rescates_evitados,
            "ahorro_preventivo_mxn": ahorro_mxn,
            "beneficiarios_protegidos": pop_protegida,
            "tasa_cumplimiento_pct": tasa_cumplimiento,
            "rutas_caducadas_rn04": expired_routes,
        },
        "rutas": routes_summary,
        "unidades": units_summary,
    }


def _match_route(question: str, context_route_id: str | None, routes: list[dict[str, Any]]) -> dict[str, Any] | None:
    q = question.lower()
    for r in routes:
        if r["nombre"].lower() in q:
            return r
    keywords = {
        "sierra": "sierra",
        "costa": "costa",
        "ruta 27": "ruta 27",
        "guanajuato": "ruta 27",
        "valle": "valle",
        "norte": "norte",
    }
    for token, pattern in keywords.items():
        if token in q:
            for r in routes:
                if pattern in r["nombre"].lower():
                    return r
    if context_route_id:
        for r in routes:
            if r["id_ruta"] == context_route_id:
                return r
    return None


def _match_unit(question: str, context_unit_id: str | None, units: list[dict[str, Any]]) -> dict[str, Any] | None:
    q = question.lower()
    for u in units:
        if u["numero_economico"].lower() in q:
            return u
    if context_unit_id:
        for u in units:
            if u["id_unidad"] == context_unit_id:
                return u
    return None


def _build_deterministic_reply(
    req: CopilotAskRequest,
    ctx: dict[str, Any],
) -> tuple[str, list[str], list[CopilotAction]]:
    q = req.question.lower()
    routes = ctx["rutas"]
    units = ctx["unidades"]
    kpis = ctx["kpis"]

    matched_route = _match_route(req.question, req.context_route_id, routes)
    matched_unit = _match_unit(req.question, req.context_unit_id, units)

    actions: list[CopilotAction] = []
    highlights: list[str] = []

    # 1. Pitch / ROI ejecutivo
    if any(k in q for k in ("roi", "ahorro", "pitch", "30 seg", "30s", "resumen", "impacto", "ganar")):
        ahorro_fmt = f"${kpis['ahorro_preventivo_mxn']:,} MXN"
        answer = (
            f"Routix protege a {kpis['beneficiarios_protegidos']:,} beneficiarios en {kpis['total_rutas']} rutas "
            f"evaluadas ({kpis['tasa_cumplimiento_pct']}% de cumplimiento normativo) y evita "
            f"{kpis['rescates_evitados_anual']} rescates mecánicos al año, generando un ahorro preventivo "
            f"estimado de {ahorro_fmt}. Hoy {kpis['rutas_listas_handoff_rn06']} expediente(s) ya superan "
            f"los 3 candados RN-06 listos para despacho a Traxi Business y Traxi Audit, mientras los "
            f"vetos RN-01 y el candado mecánico RN-02 (>50 km) bloquean automáticamente despliegues riesgosos."
        )
        highlights = [
            f"Ahorro preventivo anual: {ahorro_fmt}",
            f"Rescates mecánicos evitados/año: {kpis['rescates_evitados_anual']}",
            f"Beneficiarios protegidos sin riesgo activo: {kpis['beneficiarios_protegidos']:,}",
        ]
        actions = [
            CopilotAction(label="Ver ROI en Resumen", href="/"),
            CopilotAction(label="Abrir Handoff TRAXI (RN-06)", href="/handoff", role_hint="direccion_comite"),
        ]
        return answer, highlights, actions

    # 2. Caducidad RN-04
    if any(k in q for k in ("rn-04", "rn04", "caduc", "90", "revalid", "vigencia")):
        expired = [r for r in routes if r["caducada_rn04"] or r["estatus_flujo"] == "Requiere Revalidacion"]
        if expired:
            names = ", ".join(f"{r['nombre']} ({r['dias_sin_despliegue']} días)" for r in expired)
            answer = (
                f"Bajo la regla RN-04 (vigencia máxima de 90 días naturales sin despliegue físico), "
                f"se detectaron {len(expired)} ruta(s) vencida(s): {names}. Su estatus debe degradarse "
                f"a 'Requiere Revalidación' y queda bloqueada en RN-06 hasta emitir nuevo dictamen."
            )
            highlights = [f"RN-04: {r['nombre']} — {r['dias_sin_despliegue']} días sin despliegue" for r in expired]
            actions = [
                CopilotAction(
                    label="Ejecutar Vigencia 90d en Gobernanza",
                    href=f"/gobernanza?ruta={expired[0]['id_ruta']}",
                    role_hint="direccion_comite",
                )
            ]
            return answer, highlights, actions

    # 3. Consulta sobre unidad o recomendación RN-02
    if matched_unit or any(k in q for k in ("unidad", "recom", "rn-02", "rn02", "flota", "asign")):
        target_route = matched_route or next((r for r in routes if "costa" in r["nombre"].lower()), routes[0])
        far_50 = max(target_route["distancia_soporte_geodesica_km"], target_route["distancia_soporte_vial_km"]) > 50.0
        compatible_units = [
            u for u in units
            if u["estatus_disponibilidad"] not in ("Bloqueada", "Mantenimiento")
            and not (far_50 and str(u.get("nivel_riesgo")) in ("Alto", "Critico"))
        ]
        compatible_units.sort(key=lambda u: float(u.get("probabilidad_falla") or 1.0))

        if matched_unit:
            prob = round(float(matched_unit.get("probabilidad_falla") or 0.0) * 100, 1)
            dtcs = ", ".join(matched_unit["codigos_dtc"]) if matched_unit["codigos_dtc"] else "Sin DTC críticos"
            answer = (
                f"La unidad {matched_unit['numero_economico']} ({matched_unit['tipo_unidad']}) registra "
                f"{prob}% de probabilidad de falla a 30–90 días (Riesgo {matched_unit['nivel_riesgo']}), "
                f"estatus '{matched_unit['estatus_disponibilidad']}' y códigos OBD-II: {dtcs}. "
            )
            if str(matched_unit.get("nivel_riesgo")) in ("Alto", "Critico"):
                answer += "Por regla RN-02 queda estrictamente bloqueada (HTTP 422) en rutas a más de 50 km de taller."
            else:
                answer += "Es apta mecánicamente incluso para corredores remotos >50 km."
            highlights = [
                f"{matched_unit['numero_economico']}: Riesgo {matched_unit['nivel_riesgo']} ({prob}%)",
                f"Estatus operativo: {matched_unit['estatus_disponibilidad']}",
                f"Lecturas DTC: {dtcs}",
            ]
        else:
            best = compatible_units[0] if compatible_units else None
            best_txt = (
                f"{best['numero_economico']} ({best['tipo_unidad']}, riesgo {best['nivel_riesgo']}, "
                f"{round(float(best.get('probabilidad_falla') or 0)*100, 1)}% falla)"
                if best
                else "ninguna disponible actualmente"
            )
            answer = (
                f"Para '{target_route['nombre']}' (soporte vial a {target_route['distancia_soporte_vial_km']} km), "
                f"{'aplica restricción RN-02 (>50 km): están bloqueadas todas las unidades Alto/Crítico.' if far_50 else 'cumple cobertura <=50 km.'} "
                f"La unidad óptima recomendada en disponibilidad es {best_txt}."
            )
            highlights = [
                f"Soporte vial en {target_route['nombre']}: {target_route['distancia_soporte_vial_km']} km",
                f"Regla RN-02: {'Activa (>50 km)' if far_50 else 'En rango estándar'}",
                f"Unidades disponibles elegibles: {len(compatible_units)}",
            ]

        actions = [
            CopilotAction(label="Ver en Mapa & Recomendador", href=f"/rutas?ruta={target_route['id_ruta']}"),
            CopilotAction(label="Abrir FleetPredict IA", href="/fleetpredict", role_hint="gestor_flota"),
        ]
        return answer, highlights, actions

    # 4. Consulta sobre una ruta específica
    if matched_route:
        vetos_txt = "; ".join(matched_route["vetos"]) if matched_route["vetos"] else "Sin vetos RN-01 activos"
        score_txt = (
            f"{matched_route['puntaje_global']:.1f}/100"
            if matched_route["puntaje_global"] is not None
            else "Sin evaluar"
        )
        answer = (
            f"'{matched_route['nombre']}' ({matched_route['ubicacion']}) tiene estatus "
            f"'{matched_route['estatus_flujo']}', semáforo {matched_route['semaforo'] or 'Pendiente'} "
            f"y puntaje {score_txt}. Detalle RN-01: {vetos_txt}. Soporte mecánico vial a "
            f"{matched_route['distancia_soporte_vial_km']} km y unidad asignada: "
            f"{matched_route['unidad_asignada'] or 'Sin asignar'}."
        )
        highlights = [
            f"Estatus: {matched_route['estatus_flujo']} · Semáforo: {matched_route['semaforo']}",
            f"RN-01: {vetos_txt}",
            f"Distancia vial soporte: {matched_route['distancia_soporte_vial_km']} km",
        ]
        actions = [
            CopilotAction(
                label="Resolver en Triángulo",
                href=f"/triangulo?ruta={matched_route['id_ruta']}",
                role_hint="responsable_seguridad" if matched_route["tiene_veto_activo"] else "enlace_institucional",
            ),
            CopilotAction(label="Inspeccionar en Mapa GIS", href=f"/rutas?ruta={matched_route['id_ruta']}"),
        ]
        if matched_route["lista_handoff_rn06"]:
            actions.append(
                CopilotAction(
                    label="Emitir Handoff TRAXI",
                    href=f"/handoff?ruta={matched_route['id_ruta']}",
                    role_hint="direccion_comite",
                )
            )
        return answer, highlights, actions

    # 5. Panorama general operativo
    vetoed_names = ", ".join(r["nombre"] for r in routes if r["tiene_veto_activo"]) or "Ninguna"
    answer = (
        f"Panorama en vivo de Routix: {kpis['total_rutas']} rutas activas para "
        f"{kpis['poblacion_objetivo_total']:,} habitantes. {kpis['rutas_listas_handoff_rn06']} ruta(s) "
        f"listas para Handoff TRAXI (RN-06), {kpis['unidades_riesgo_alto_critico']} unidad(es) en riesgo "
        f"Alto/Crítico y vetos RN-01 activos en: {vetoed_names}."
    )
    highlights = [
        f"Listas para TRAXI (RN-06): {kpis['rutas_listas_handoff_rn06']} de {kpis['total_rutas']}",
        f"Vetos RN-01 activos: {vetoed_names}",
        f"Ahorro preventivo estimado: ${kpis['ahorro_preventivo_mxn']:,} MXN/año",
    ]
    actions = [
        CopilotAction(label="Explorar Mapa GIS", href="/rutas"),
        CopilotAction(label="Abrir Handoff TRAXI", href="/handoff", role_hint="direccion_comite"),
    ]
    return answer, highlights, actions


def _ask_gemini_api(
    question: str,
    live_ctx: dict[str, Any],
    history: list[dict[str, str]],
) -> tuple[str | None, str]:
    """Consulta Gemini generateContent por header x-goog-api-key sin exponer la llave en logs/URL."""
    settings = get_settings()
    api_key = (settings.gemini_api_key or "").strip()
    model = settings.gemini_model.strip() or "gemini-2.5-flash"
    if not api_key:
        return None, "routix-rules-v1"

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    history_lines = "\n".join(
        f"- {turn['role']}: {turn['content']}" for turn in history[-4:]
    )
    history_block = f"HISTORIAL RECIENTE:\n{history_lines}\n\n" if history_lines else ""
    user_prompt = (
        "SNAPSHOT OPERATIVO EN VIVO (JSON):\n"
        f"{json.dumps(live_ctx, ensure_ascii=False)}\n\n"
        f"{history_block}"
        f"PREGUNTA DEL USUARIO:\n{question}"
    )

    body = {
        "system_instruction": {"parts": [{"text": _GEMINI_SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.25,
            "maxOutputTokens": 900,
            "thinkingConfig": {"thinkingBudget": 0},
        },
    }

    try:
        with httpx.Client(timeout=settings.gemini_timeout_seconds) as client:
            resp = client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=body,
            )
        if resp.status_code != 200:
            return None, "routix-rules-v1"
        payload = resp.json()
        candidates = payload.get("candidates") or []
        if not candidates:
            return None, "routix-rules-v1"
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(str(p.get("text", "")) for p in parts).strip()
        if not text:
            return None, "routix-rules-v1"
        return text, model
    except Exception:
        return None, "routix-rules-v1"


@router.get("/status", response_model=CopilotStatusResponse)
def get_copilot_status(
    _: UserContext = Depends(get_current_user),
) -> CopilotStatusResponse:
    """Informa si GEMINI_API_KEY está configurada sin exponer credenciales."""
    configured, model = _has_gemini_key()
    return CopilotStatusResponse(
        gemini_configured=configured,
        model=model if configured else "routix-rules-v1",
        active_mode="gemini" if configured else "deterministic",
    )


@router.post("/ask", response_model=CopilotAskResponse)
def ask_copilot(
    req: CopilotAskRequest,
    repo: DataRepository = Depends(get_repository),
    _: UserContext = Depends(get_current_user),
) -> CopilotAskResponse:
    """Responde preguntas operativas con Gemini API (si hay key) o motor determinístico en vivo."""
    t0 = time.perf_counter()
    configured, _ = _has_gemini_key()
    live_ctx = _build_live_context(repo)
    fallback_answer, highlights, actions = _build_deterministic_reply(req, live_ctx)

    gemini_text: str | None = None
    used_model = "routix-rules-v1"
    if configured:
        gemini_text, used_model = _ask_gemini_api(
            req.question,
            live_ctx,
            [{"role": h.role, "content": h.content} for h in req.history],
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return CopilotAskResponse(
        answer=gemini_text or fallback_answer,
        mode="gemini" if gemini_text else "deterministic",
        model=used_model,
        highlights=highlights,
        actions=actions,
        gemini_configured=configured,
        latency_ms=elapsed_ms,
    )
