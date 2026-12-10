"""Inferencia explicable FleetPredict (XGBoost + SHAP) y validacion RN-02."""

import json
from pathlib import Path
import time
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap

from app.ml.train_model import (
    FEATURE_COLUMNS,
    FEATURE_LABELS_ES,
    MODEL_PATH,
    train_and_save_model,
)
from app.schemas.fleet import CompatibilityResult, ShapFactor, WorkOrderItem

def _resolve_contracts_catalog_path() -> Path:
    """Localiza el catalogo SAE J2012 en el monorepo o dentro de contenedores Docker."""
    current = Path(__file__).resolve()
    rel_path = Path("packages") / "contracts" / "obd2_sae_j2012_catalog.json"
    for parent in current.parents:
        candidate = parent / rel_path
        if candidate.exists():
            return candidate
    fallback_base = current.parents[2] if len(current.parents) > 2 else current.parent
    return fallback_base / rel_path


CONTRACTS_CATALOG_PATH = _resolve_contracts_catalog_path()

_CACHED_BUNDLE: dict[str, Any] | None = None
_CACHED_EXPLAINER: shap.TreeExplainer | None = None


def load_dtc_catalog() -> dict[str, Any]:
    """Carga el catalogo SAE J2012 desde packages/contracts."""
    if CONTRACTS_CATALOG_PATH.exists():
        return json.loads(CONTRACTS_CATALOG_PATH.read_text(encoding="utf-8"))
    return {"standard": "OBD-II SAE J2012", "version": "1.0.0", "codes": []}


def ensure_model_ready() -> tuple[dict[str, Any], shap.TreeExplainer]:
    """Carga el modelo XGBoost serializado (lo entrena si no existe) y TreeExplainer."""
    global _CACHED_BUNDLE, _CACHED_EXPLAINER
    if _CACHED_BUNDLE is not None and _CACHED_EXPLAINER is not None:
        return _CACHED_BUNDLE, _CACHED_EXPLAINER

    if not MODEL_PATH.exists():
        train_and_save_model()

    bundle = joblib.load(MODEL_PATH)
    explainer = shap.TreeExplainer(bundle["model"])
    _CACHED_BUNDLE = bundle
    _CACHED_EXPLAINER = explainer
    return bundle, explainer


def _extract_feature_vector(
    unit: dict[str, Any], telemetry: dict[str, Any], catalog_map: dict[str, dict[str, Any]]
) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    dtcs = telemetry.get("codigos_dtc_obd") or []
    enriched_dtcs: list[dict[str, Any]] = []
    crit_count = 0
    high_count = 0
    max_weight = 0.0
    has_cooling = 0
    has_brake = 0
    has_injection = 0
    has_generator = 0

    for item in dtcs:
        code = str(item.get("codigo", "")).upper().strip()
        cat = catalog_map.get(code, {})
        sev = str(item.get("severidad") or cat.get("severity") or "media").lower()
        sub = str(item.get("subsistema") or cat.get("subsystem") or "general").lower()
        weight = float(cat.get("weight") or (0.9 if sev == "critica" else 0.78 if sev == "alta" else 0.45))

        if sev == "critica":
            crit_count += 1
        elif sev == "alta":
            high_count += 1
        max_weight = max(max_weight, weight)

        if sub == "enfriamiento":
            has_cooling = 1
        elif sub == "frenos":
            has_brake = 1
        elif sub == "inyeccion":
            has_injection = 1
        elif sub == "generador_electrico":
            has_generator = 1

        enriched_dtcs.append({
            "codigo": code,
            "severidad": sev,
            "subsistema": sub,
            "descripcion": item.get("descripcion") or cat.get("description") or f"Codigo OBD-II {code}",
            "accion": cat.get("preventive_action") or f"Inspeccionar subsistema {sub} ({code}).",
        })

    antiguedad = max(0, 2026 - int(unit["anio_modelo"]))
    row = {
        "antiguedad_anios": antiguedad,
        "kilometraje_actual": int(unit["kilometraje_actual"]),
        "horas_operacion_total": int(unit["horas_operacion_total"]),
        "temperatura_motor_c": float(telemetry["temperatura_motor_c"]),
        "consumo_combustible_km_l": float(telemetry["consumo_combustible_km_l"]),
        "dias_desde_ultimo_mantenimiento": int(telemetry["dias_desde_ultimo_mantenimiento"]),
        "fallas_previas_12m": int(telemetry["fallas_previas_12m"]),
        "dtc_count_total": len(enriched_dtcs),
        "dtc_count_critica": crit_count,
        "dtc_count_alta": high_count,
        "dtc_max_weight": max_weight,
        "has_cooling_dtc": has_cooling,
        "has_brake_dtc": has_brake,
        "has_injection_dtc": has_injection,
        "has_generator_dtc": has_generator,
        "is_aula_movil": 1 if unit["tipo_unidad"] == "Aula Movil" else 0,
    }
    return pd.DataFrame([row], columns=FEATURE_COLUMNS), enriched_dtcs


def _risk_level_from_prob(prob: float) -> str:
    if prob >= 0.85:
        return "Critico"
    if prob >= 0.60:
        return "Alto"
    if prob >= 0.30:
        return "Medio"
    return "Bajo"


def _compute_subsystem_risks(
    features: pd.Series, base_prob: float, enriched_dtcs: list[dict[str, Any]]
) -> dict[str, float]:
    temp = float(features["temperatura_motor_c"])
    kml = float(features["consumo_combustible_km_l"])
    km = float(features["kilometraje_actual"])
    days = float(features["dias_desde_ultimo_mantenimiento"])

    dtc_subs = {d["subsistema"] for d in enriched_dtcs}
    frenos = min(0.99, max(0.05, 0.12 + 0.18 * (km / 250000.0) + (0.62 if "frenos" in dtc_subs else 0.0)))
    inyeccion = min(0.99, max(0.05, 0.10 + 0.25 * max(0.0, 4.2 - kml) + (0.48 if "inyeccion" in dtc_subs else 0.0)))
    generador = min(0.99, max(0.05, 0.08 + 0.15 * (days / 180.0) + (0.58 if "generador_electrico" in dtc_subs else 0.0)))
    enfriamiento = min(0.99, max(0.05, 0.10 + 0.025 * max(0.0, temp - 90.0) + (0.55 if "enfriamiento" in dtc_subs else 0.0)))

    return {
        "frenos": round(max(frenos, base_prob * 0.4), 2),
        "inyeccion": round(max(inyeccion, base_prob * 0.4), 2),
        "generador_electrico": round(max(generador, base_prob * 0.35), 2),
        "enfriamiento": round(max(enfriamiento, base_prob * 0.4), 2),
    }


def _build_work_orders(
    nivel_riesgo: str,
    subsystem_risks: dict[str, float],
    enriched_dtcs: list[dict[str, Any]],
    dias_mant: int,
) -> list[WorkOrderItem]:
    orders: list[WorkOrderItem] = []
    severity_rank = {"critica": 0, "alta": 1, "media": 2, "baja": 3}

    for dtc in enriched_dtcs:
        sev = dtc["severidad"] if dtc["severidad"] in severity_rank else "media"
        orders.append(
            WorkOrderItem(
                prioridad=sev,  # type: ignore[arg-type]
                subsistema=dtc["subsistema"],
                orden=f"[{dtc['codigo']}] {dtc['accion']}",
            )
        )

    if dias_mant >= 90:
        orders.append(
            WorkOrderItem(
                prioridad="alta",
                subsistema="general",
                orden=f"Ejecutar servicio preventivo mayor ({dias_mant} dias sin mantenimiento).",
            )
        )

    if subsystem_risks["enfriamiento"] >= 0.70 and not any(o.subsistema == "enfriamiento" for o in orders):
        orders.append(
            WorkOrderItem(
                prioridad="alta",
                subsistema="enfriamiento",
                orden="Prueba de presion en radiador, bomba de agua y termostato.",
            )
        )

    if not orders:
        prio = "media" if nivel_riesgo == "Medio" else "baja"
        orders.append(
            WorkOrderItem(
                prioridad=prio,  # type: ignore[arg-type]
                subsistema="general",
                orden="Unidad en condiciones saludables; mantener inspeccion preventiva rutinaria.",
            )
        )

    orders.sort(key=lambda o: severity_rank[o.prioridad])
    return orders


def predict_unit_failure(
    unit: dict[str, Any], telemetry: dict[str, Any]
) -> dict[str, Any]:
    """Ejecuta inferencia XGBoost + valores SHAP explicables (<3s)."""
    t0 = time.perf_counter()
    bundle, explainer = ensure_model_ready()
    catalog = load_dtc_catalog()
    catalog_map = {str(c["code"]).upper(): c for c in catalog.get("codes", [])}

    X_df, enriched_dtcs = _extract_feature_vector(unit, telemetry, catalog_map)
    model = bundle["model"]
    prob = float(model.predict_proba(X_df)[:, 1][0])
    prob = round(max(0.01, min(0.99, prob)), 4)
    nivel_riesgo = _risk_level_from_prob(prob)

    raw_shap = explainer.shap_values(X_df)
    if isinstance(raw_shap, list):
        shap_arr = np.asarray(raw_shap[-1])[0]
    else:
        arr = np.asarray(raw_shap)
        shap_arr = arr[0, :, 1] if arr.ndim == 3 else arr[0]

    features_row = X_df.iloc[0]
    factors: list[ShapFactor] = []
    for idx, col in enumerate(FEATURE_COLUMNS):
        val = features_row[col]
        factors.append(
            ShapFactor(
                feature=col,
                etiqueta=FEATURE_LABELS_ES.get(col, col),
                valor_actual=float(val) if isinstance(val, (np.floating, float)) else int(val),
                impacto_shap=round(float(shap_arr[idx]), 4),
            )
        )
    factors.sort(key=lambda f: abs(f.impacto_shap), reverse=True)
    top_factors = factors[:6]

    subsystems = _compute_subsystem_risks(features_row, prob, enriched_dtcs)
    orders = _build_work_orders(
        nivel_riesgo,
        subsystems,
        enriched_dtcs,
        int(telemetry["dias_desde_ultimo_mantenimiento"]),
    )
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "probabilidad_falla": prob,
        "nivel_riesgo": nivel_riesgo,
        "componentes_criticos": subsystems,
        "factores_explicativos_shap": [f.model_dump() for f in top_factors],
        "recomendaciones_mantenimiento": [o.model_dump() for o in orders],
        "latencia_ms": latency_ms,
    }


def validate_unit_route_compatibility_rn02(
    route: dict[str, Any],
    unit: dict[str, Any],
    nivel_riesgo: str,
    geodesic_km: float,
    road_km: float,
) -> CompatibilityResult:
    """RN-02: Bloquea unidades con riesgo Alto o Critico si el soporte supera 50 km."""
    evaluated_km = round(max(geodesic_km, road_km), 2)
    is_high_risk = nivel_riesgo in ("Alto", "Critico")
    exceeds_limit = evaluated_km > 50.0
    compatible = not (is_high_risk and exceeds_limit)

    if not compatible:
        return CompatibilityResult(
            id_ruta=route["id_ruta"],
            id_unidad=unit["id_unidad"],
            numero_economico=unit["numero_economico"],
            nivel_riesgo_unidad=nivel_riesgo,  # type: ignore[arg-type]
            distancia_geodesica_km=round(geodesic_km, 2),
            distancia_vial_km=round(road_km, 2),
            distancia_evaluada_km=evaluated_km,
            limite_rn02_km=50.0,
            compatible=False,
            regla_violada="RN-02",
            mensaje=(
                f"RN-02 BLOQUEADO: La unidad {unit['numero_economico']} tiene riesgo {nivel_riesgo} "
                f"y la ruta '{route['nombre']}' se ubica a {evaluated_km} km del soporte mecanico "
                f"mas cercano (limite estricto: 50.0 km)."
            ),
        )

    return CompatibilityResult(
        id_ruta=route["id_ruta"],
        id_unidad=unit["id_unidad"],
        numero_economico=unit["numero_economico"],
        nivel_riesgo_unidad=nivel_riesgo,  # type: ignore[arg-type]
        distancia_geodesica_km=round(geodesic_km, 2),
        distancia_vial_km=round(road_km, 2),
        distancia_evaluada_km=evaluated_km,
        limite_rn02_km=50.0,
        compatible=True,
        regla_violada=None,
        mensaje=(
            f"Compatible: Unidad {unit['numero_economico']} (riesgo {nivel_riesgo}) "
            f"validada para ruta a {evaluated_km} km de soporte mecanico."
        ),
    )
