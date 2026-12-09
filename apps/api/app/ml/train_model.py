"""Generacion de dataset sintetico OBD-II (>=1,800 registros) y entrenamiento XGBoost."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "fleetpredict_model.joblib"
METADATA_PATH = ARTIFACTS_DIR / "model_metadata.json"

FEATURE_COLUMNS: list[str] = [
    "antiguedad_anios",
    "kilometraje_actual",
    "horas_operacion_total",
    "temperatura_motor_c",
    "consumo_combustible_km_l",
    "dias_desde_ultimo_mantenimiento",
    "fallas_previas_12m",
    "dtc_count_total",
    "dtc_count_critica",
    "dtc_count_alta",
    "dtc_max_weight",
    "has_cooling_dtc",
    "has_brake_dtc",
    "has_injection_dtc",
    "has_generator_dtc",
    "is_aula_movil",
]

FEATURE_LABELS_ES: dict[str, str] = {
    "antiguedad_anios": "Antiguedad de unidad (anios)",
    "kilometraje_actual": "Kilometraje acumulado",
    "horas_operacion_total": "Horas totales de operacion",
    "temperatura_motor_c": "Temperatura de motor (C)",
    "consumo_combustible_km_l": "Rendimiento combustible (km/L)",
    "dias_desde_ultimo_mantenimiento": "Dias sin mantenimiento",
    "fallas_previas_12m": "Fallas previas (12 meses)",
    "dtc_count_total": "Total codigos DTC activos",
    "dtc_count_critica": "Codigos DTC severidad critica",
    "dtc_count_alta": "Codigos DTC severidad alta",
    "dtc_max_weight": "Severidad maxima OBD-II",
    "has_cooling_dtc": "Falla en enfriamiento (P0217/P0118)",
    "has_brake_dtc": "Falla en frenos ABS (C0035/C0040)",
    "has_injection_dtc": "Falla en inyeccion (P0300/P0420)",
    "has_generator_dtc": "Falla generador/electrico (P0562/P0620)",
    "is_aula_movil": "Unidad tipo Aula Movil",
}


def generate_synthetic_telemetry_dataset(
    n_samples: int = 1800, seed: int = 42
) -> pd.DataFrame:
    """Genera registros sinteticos de telemetria OBD-II con correlaciones fisicas reales."""
    rng = np.random.default_rng(seed)
    current_year = 2026

    anio_modelo = rng.integers(2016, 2026, size=n_samples)
    antiguedad_anios = current_year - anio_modelo
    is_aula_movil = rng.binomial(1, 0.65, size=n_samples)

    # Kilometraje y horas correlacionados con la antiguedad
    kilometraje_actual = np.clip(
        antiguedad_anios * rng.normal(28000, 7500, size=n_samples) + rng.normal(12000, 6000, size=n_samples),
        5000,
        380000,
    ).astype(int)
    horas_operacion_total = np.clip(
        (kilometraje_actual / 34.0) + is_aula_movil * rng.normal(650, 220, size=n_samples),
        200,
        14000,
    ).astype(int)

    dias_desde_ultimo_mantenimiento = np.clip(
        rng.gamma(shape=2.4, scale=28.0, size=n_samples) + antiguedad_anios * 4.5,
        1,
        240,
    ).astype(int)

    fallas_previas_12m = np.clip(
        rng.poisson(lam=0.35 + 0.28 * antiguedad_anios + 0.008 * dias_desde_ultimo_mantenimiento),
        0,
        10,
    ).astype(int)

    # Probabilidad fisica latente de presentar codigos DTC
    wear_factor = (
        0.15 * (kilometraje_actual / 250000.0)
        + 0.25 * (dias_desde_ultimo_mantenimiento / 150.0)
        + 0.25 * (fallas_previas_12m / 5.0)
        + 0.12 * (antiguedad_anios / 10.0)
    )
    has_cooling_dtc = rng.binomial(1, np.clip(0.05 + 0.45 * wear_factor, 0.02, 0.75))
    has_brake_dtc = rng.binomial(1, np.clip(0.04 + 0.40 * wear_factor, 0.02, 0.70))
    has_injection_dtc = rng.binomial(1, np.clip(0.08 + 0.50 * wear_factor, 0.04, 0.80))
    has_generator_dtc = rng.binomial(
        1, np.clip(0.04 + 0.35 * wear_factor + 0.08 * is_aula_movil, 0.02, 0.72)
    )

    dtc_count_total = has_cooling_dtc + has_brake_dtc + has_injection_dtc + has_generator_dtc
    dtc_count_critica = has_cooling_dtc + has_brake_dtc
    dtc_count_alta = has_generator_dtc + (has_injection_dtc * rng.binomial(1, 0.5, size=n_samples))

    dtc_max_weight = np.where(
        has_cooling_dtc == 1,
        0.95,
        np.where(
            has_brake_dtc == 1,
            0.92,
            np.where(
                dtc_count_alta > 0,
                0.82,
                np.where(has_injection_dtc == 1, 0.50, 0.0),
            ),
        ),
    )

    # Temperatura de motor sube ante sobrecarga/desgaste y fallas de enfriamiento
    temperatura_motor_c = np.round(
        np.clip(
            84.0
            + 0.028 * dias_desde_ultimo_mantenimiento
            + 1.6 * fallas_previas_12m
            + 14.5 * has_cooling_dtc
            + rng.normal(0.0, 3.2, size=n_samples),
            72.0,
            126.0,
        ),
        2,
    )

    # Rendimiento km/L cae con desgaste y fallas de inyeccion
    consumo_combustible_km_l = np.round(
        np.clip(
            5.15
            - 0.0000045 * kilometraje_actual
            - 0.004 * dias_desde_ultimo_mantenimiento
            - 0.75 * has_injection_dtc
            - 0.35 * has_cooling_dtc
            + rng.normal(0.0, 0.28, size=n_samples),
            1.8,
            6.5,
        ),
        2,
    )

    # Log-odds de falla mecanica a 30-90 dias
    logit = (
        -4.15
        + 0.14 * antiguedad_anios
        + 0.0000075 * kilometraje_actual
        + 0.014 * dias_desde_ultimo_mantenimiento
        + 0.42 * fallas_previas_12m
        + 0.085 * np.maximum(0.0, temperatura_motor_c - 92.0)
        + 0.75 * np.maximum(0.0, 3.8 - consumo_combustible_km_l)
        + 1.65 * dtc_count_critica
        + 0.95 * dtc_count_alta
        + 0.35 * is_aula_movil * has_generator_dtc
        + rng.normal(0.0, 0.35, size=n_samples)
    )
    prob = 1.0 / (1.0 + np.exp(-logit))
    falla_30_90d = rng.binomial(1, prob)

    return pd.DataFrame({
        "antiguedad_anios": antiguedad_anios,
        "kilometraje_actual": kilometraje_actual,
        "horas_operacion_total": horas_operacion_total,
        "temperatura_motor_c": temperatura_motor_c,
        "consumo_combustible_km_l": consumo_combustible_km_l,
        "dias_desde_ultimo_mantenimiento": dias_desde_ultimo_mantenimiento,
        "fallas_previas_12m": fallas_previas_12m,
        "dtc_count_total": dtc_count_total,
        "dtc_count_critica": dtc_count_critica,
        "dtc_count_alta": dtc_count_alta,
        "dtc_max_weight": dtc_max_weight,
        "has_cooling_dtc": has_cooling_dtc,
        "has_brake_dtc": has_brake_dtc,
        "has_injection_dtc": has_injection_dtc,
        "has_generator_dtc": has_generator_dtc,
        "is_aula_movil": is_aula_movil,
        "falla_30_90d": falla_30_90d,
    })


def train_and_save_model(n_samples: int = 1800, seed: int = 42) -> dict[str, Any]:
    """Entrena XGBoost sobre dataset sintetico y serializa el modelo + metricas."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df = generate_synthetic_telemetry_dataset(n_samples=n_samples, seed=seed)

    X = df[FEATURE_COLUMNS]
    y = df["falla_30_90d"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=seed, stratify=y
    )

    model = XGBClassifier(
        n_estimators=160,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.88,
        colsample_bytree=0.88,
        eval_metric="logloss",
        random_state=seed,
        n_jobs=2,
    )
    model.fit(X_train, y_train)

    y_prob = model.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)
    roc_auc = round(float(roc_auc_score(y_test, y_prob)), 4)
    f1 = round(float(f1_score(y_test, y_pred)), 4)

    bundle = {
        "model": model,
        "feature_columns": FEATURE_COLUMNS,
        "feature_labels": FEATURE_LABELS_ES,
    }
    joblib.dump(bundle, MODEL_PATH)

    metadata = {
        "model_type": "XGBClassifier",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_rows": int(len(df)),
        "positive_rate": round(float(y.mean()), 4),
        "test_roc_auc": roc_auc,
        "test_f1": f1,
        "feature_columns": FEATURE_COLUMNS,
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    metrics = train_and_save_model()
    print("FleetPredict XGBoost trained:", json.dumps(metrics))
