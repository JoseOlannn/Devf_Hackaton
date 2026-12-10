"""Pruebas unitarias y de integracion para las 6 reglas de negocio (RN-01 a RN-06), ML y RBAC."""

import io
import time

from fastapi.testclient import TestClient

from app.schemas.fleet import WorkOrderItem
from app.services.geospatial import estimate_road_distance_km

RUTA_27_ID = "66666666-6666-4666-8666-666666666601"
RUTA_SIERRA_ALTA_ID = "66666666-6666-4666-8666-666666666602"
RUTA_COSTA_REMOTA_ID = "66666666-6666-4666-8666-666666666603"
RUTA_VALLE_CENTRAL_ID = "66666666-6666-4666-8666-666666666604"
RUTA_NORTE_HISTORICA_ID = "66666666-6666-4666-8666-666666666605"

UNIDAD_AM101_BAJO_ID = "33333333-3333-4333-8333-333333333301"
UNIDAD_AM102_MEDIO_ID = "33333333-3333-4333-8333-333333333302"
UNIDAD_AM103_ALTO_ID = "33333333-3333-4333-8333-333333333303"
UNIDAD_AM104_CRITICO_ID = "33333333-3333-4333-8333-333333333304"
UNIDAD_AB201_BAJO_ID = "33333333-3333-4333-8333-333333333305"
UNIDAD_AB202_ALTO_ID = "33333333-3333-4333-8333-333333333306"


def _headers(role: str) -> dict[str, str]:
    return {"X-Demo-Role": role}


# ------------------------------------------------------------------------------
# RN-01: Veto Preventivo del Triangulo No Negociable
# ------------------------------------------------------------------------------
def test_rn01_veto_alto_riesgo_sin_patio_pese_a_score_mayor_75(client: TestClient) -> None:
    """Ruta Sierra Alta con puntaje > 75 pero alerta Alto sin patio debe ser Rojo + Veto."""
    resp = client.post(
        f"/api/v1/routes/{RUTA_SIERRA_ALTA_ID}/evaluate-triangle",
        headers=_headers("direccion_comite"),
        json={
            "pesos": {
                "seguridad": 0.15,
                "soporte_tecnico": 0.35,
                "institucional": 0.35,
                "factores_externos": 0.15,
            },
            "score_soporte_tecnico_manual": 95.0,
            "score_factores_externos": 95.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["puntaje_global"] > 75.0
    assert data["tiene_veto_activo"] is True
    assert data["semaforo"] == "Rojo"
    assert any(
        v["bloqueante"] == "SEGURIDAD_PATIO_ALTA_ALERTA" for v in data["detalle_veto"]
    )


def test_rn01_veto_sin_convenio_o_permiso_municipal(client: TestClient) -> None:
    """Falta de permiso municipal aprobado activa veto RN-01."""
    resp = client.post(
        f"/api/v1/routes/{RUTA_VALLE_CENTRAL_ID}/evaluate-triangle",
        headers=_headers("enlace_institucional"),
        json={"score_factores_externos": 90.0},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["tiene_veto_activo"] is True
    assert data["semaforo"] == "Rojo"
    assert any(
        v["bloqueante"] == "PERMISO_MUNICIPAL_NO_APROBADO" for v in data["detalle_veto"]
    )


def test_rn01_veto_sin_soporte_mecanico_en_cobertura(client: TestClient) -> None:
    """Localidad aislada sin Base TRAXION ni Taller en radio activa veto RN-01."""
    create_resp = client.post(
        "/api/v1/routes",
        headers=_headers("planeador_rutas"),
        json={
            "nombre": "Ruta Desierto Aislado",
            "tipo_operacion": "educativa",
            "estado": "Chihuahua",
            "municipio": "Ojinaga",
            "localidad": "El Mulato",
            "latitud": 29.3500,
            "longitud": -104.2100,
            "poblacion_objetivo": 310,
            "rezago_educativo_pct": 44.0,
            "duracion_meses": 6,
        },
    )
    assert create_resp.status_code == 201
    new_id = create_resp.json()["id_ruta"]

    client.put(
        f"/api/v1/routes/{new_id}/security-checklist",
        headers=_headers("responsable_seguridad"),
        json={
            "nivel_alerta_estatal": "Bajo",
            "tiene_patio_nocturno": True,
            "tiene_muros_perimetrales": True,
            "tiene_iluminacion": True,
            "tiene_camaras_perimetrales": True,
            "vigilancia_confirmada": True,
            "apropiacion_comunitaria_score": 90.0,
            "evidencia_urls": [],
        },
    )
    inst_resp = client.put(
        f"/api/v1/routes/{new_id}/institutional",
        headers=_headers("enlace_institucional"),
        json={
            "entidad_educativa": "INEA",
            "estatus_convenio_educativo": "Firmado",
            "permiso_municipal_estatus": "Aprobado",
            "aliados_locales_vinculados": [],
        },
    )
    assert inst_resp.status_code == 200
    data = inst_resp.json()
    assert data["tiene_veto_activo"] is True
    assert data["semaforo"] == "Rojo"
    assert any(
        v["bloqueante"] == "SIN_SOPORTE_MECANICO_EN_COBERTURA"
        for v in data["detalle_veto"]
    )


# ------------------------------------------------------------------------------
# RN-02: Restriccion Mecanica por Distancia (>50 km bloquea Alto/Critico)
# ------------------------------------------------------------------------------
def test_rn02_bloquea_unidad_alto_y_critico_en_ruta_costa_remota(client: TestClient) -> None:
    """Ruta Costa Remota (>50 km) debe bloquear unidades Alto y Critico con HTTP 422."""
    for unit_id in (UNIDAD_AM103_ALTO_ID, UNIDAD_AM104_CRITICO_ID):
        check_resp = client.post(
            "/api/v1/fleet/compatibility/check",
            headers=_headers("gestor_flota"),
            json={"id_ruta": RUTA_COSTA_REMOTA_ID, "id_unidad": unit_id},
        )
        assert check_resp.status_code == 200
        compat = check_resp.json()
        assert compat["compatible"] is False
        assert compat["regla_violada"] == "RN-02"
        assert compat["distancia_geodesica_km"] > 50.0

        assign_resp = client.post(
            f"/api/v1/fleet/routes/{RUTA_COSTA_REMOTA_ID}/assign-unit",
            headers=_headers("gestor_flota"),
            json={"id_unidad": unit_id},
        )
        assert assign_resp.status_code == 422
        assert assign_resp.json()["detail"]["regla_violada"] == "RN-02"


def test_rn02_permite_unidad_riesgo_bajo_en_ruta_costa_remota(client: TestClient) -> None:
    """Unidad con riesgo Bajo si puede asignarse a Ruta Costa Remota (>50 km)."""
    assign_resp = client.post(
        f"/api/v1/fleet/routes/{RUTA_COSTA_REMOTA_ID}/assign-unit",
        headers=_headers("gestor_flota"),
        json={"id_unidad": UNIDAD_AM101_BAJO_ID},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["compatible"] is True


# ------------------------------------------------------------------------------
# RN-03: Auditoria de Dictaminacion Obligatoria + RBAC
# ------------------------------------------------------------------------------
def test_rn03_rechaza_justificacion_vacia_y_registra_bitacora_inmutable(
    client: TestClient,
) -> None:
    """Dictamen sin justificacion falla 422; dictamen valido guarda snapshot en bitacora."""
    bad_resp = client.post(
        f"/api/v1/routes/{RUTA_27_ID}/dictamen",
        headers=_headers("direccion_comite"),
        json={
            "nuevo_estatus": "Aprobada",
            "motivo_categoria": "Revision",
            "justificacion_detalle": "          ",
        },
    )
    assert bad_resp.status_code == 422

    # Rol distinto a direccion_comite no puede dictaminar
    forbidden = client.post(
        f"/api/v1/routes/{RUTA_27_ID}/dictamen",
        headers=_headers("planeador_rutas"),
        json={
            "nuevo_estatus": "Aprobada",
            "motivo_categoria": "Revision",
            "justificacion_detalle": "Intento de dictamen sin rol de comite.",
        },
    )
    assert forbidden.status_code == 403

    ok_resp = client.post(
        f"/api/v1/routes/{RUTA_27_ID}/dictamen",
        headers=_headers("direccion_comite"),
        json={
            "nuevo_estatus": "Aprobada",
            "motivo_categoria": "Ratificacion Comite",
            "justificacion_detalle": "Se ratifica viabilidad integral de Ruta 27 previa al handoff.",
        },
    )
    assert ok_resp.status_code == 200
    entry = ok_resp.json()
    assert entry["snapshot_puntajes"]["puntaje_global"] == 89.5

    log_resp = client.get(
        f"/api/v1/routes/{RUTA_27_ID}/audit-log",
        headers=_headers("direccion_comite"),
    )
    assert log_resp.status_code == 200
    assert len(log_resp.json()) >= 2


# ------------------------------------------------------------------------------
# RN-04: Vigencia de 90 Dias
# ------------------------------------------------------------------------------
def test_rn04_degrada_ruta_norte_historica_y_bloquea_handoff(client: TestClient) -> None:
    """Ruta Norte Historica (96 dias) debe degradarse a Requiere Revalidacion."""
    exp_resp = client.post(
        "/api/v1/routes/enforce-expiry",
        headers=_headers("direccion_comite"),
    )
    assert exp_resp.status_code == 200
    body = exp_resp.json()
    assert body["total_degradadas"] >= 1
    assert any(r["id_ruta"] == RUTA_NORTE_HISTORICA_ID for r in body["rutas_degradadas"])

    route_resp = client.get(f"/api/v1/routes/{RUTA_NORTE_HISTORICA_ID}")
    assert route_resp.status_code == 200
    assert route_resp.json()["ruta"]["estatus_flujo"] == "Requiere Revalidacion"

    handoff_resp = client.post(
        f"/api/v1/routes/{RUTA_NORTE_HISTORICA_ID}/handoff",
        headers=_headers("direccion_comite"),
    )
    assert handoff_resp.status_code == 409


# ------------------------------------------------------------------------------
# RN-05: Recalculo Automatico ante Eventos Dinamicos
# ------------------------------------------------------------------------------
def test_rn05_recalculo_al_cambiar_alerta_seguridad_a_alto(client: TestClient) -> None:
    """Subir alerta a Alto sin patio seguro degrada Ruta 27 y emite alertas tecnicas."""
    resp = client.put(
        f"/api/v1/routes/{RUTA_27_ID}/security-checklist",
        headers=_headers("responsable_seguridad"),
        json={
            "nivel_alerta_estatal": "Alto",
            "tiene_patio_nocturno": False,
            "tiene_muros_perimetrales": False,
            "tiene_iluminacion": False,
            "tiene_camaras_perimetrales": False,
            "vigilancia_confirmada": False,
            "apropiacion_comunitaria_score": 55.0,
            "evidencia_urls": [],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["tiene_veto_activo"] is True
    assert data["semaforo"] == "Rojo"
    assert data["estatus_flujo_actual"] == "Condicionada"
    assert len(data["alertas_tecnicas"]) >= 2


def test_rn05_recalculo_automatico_al_ingresar_dtc_critico_en_unidad_asignada(
    client: TestClient,
) -> None:
    """Ingresar DTC critico en unidad preasignada a Ruta 27 genera alerta tecnica RN-05."""
    resp = client.post(
        f"/api/v1/fleet/units/{UNIDAD_AM101_BAJO_ID}/telemetry",
        headers=_headers("gestor_flota"),
        json={
            "temperatura_motor_c": 114.5,
            "consumo_combustible_km_l": 2.2,
            "codigos_dtc_obd": [
                {"codigo": "P0217", "severidad": "critica", "subsistema": "enfriamiento"},
                {"codigo": "C0035", "severidad": "critica", "subsistema": "frenos"},
            ],
            "dias_desde_ultimo_mantenimiento": 160,
            "fallas_previas_12m": 4,
            "kilometraje_actual": 215000,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["nivel_riesgo"] in ("Alto", "Critico")
    assert len(data["alertas_tecnicas"]) >= 1
    assert any("RN-05" in a for a in data["alertas_tecnicas"])


# ------------------------------------------------------------------------------
# RN-06: Candado de Integracion a TRAXI y Mock Receiver
# ------------------------------------------------------------------------------
def test_rn06_handoff_exitoso_en_ruta27_y_bloqueado_en_no_elegibles(
    client: TestClient,
) -> None:
    """Handoff pasa en Ruta 27 y retorna 409 en Sierra Alta / Valle Central."""
    for blocked_id in (RUTA_SIERRA_ALTA_ID, RUTA_VALLE_CENTRAL_ID):
        blocked = client.post(
            f"/api/v1/routes/{blocked_id}/handoff",
            headers=_headers("direccion_comite"),
        )
        assert blocked.status_code == 409

    ok_resp = client.post(
        f"/api/v1/routes/{RUTA_27_ID}/handoff",
        headers=_headers("direccion_comite"),
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["enviado"] is True
    assert body["receipt"]["folio_confirmacion"].startswith("TRAXI-HO-")
    assert body["audit_entry"]["handoff_traxi_enviado"] is True
    assert body["payload"]["fleetpredict_certificacion"]["cumple_rn02"] is True


# ------------------------------------------------------------------------------
# FleetPredict ML (XGBoost + SHAP <3s), CSV Upload, Geoespacial, Comparador y KPIs
# ------------------------------------------------------------------------------
def test_ml_xgboost_shap_latencia_y_explicabilidad(client: TestClient) -> None:
    """Inferencia FleetPredict responde <3s con SHAP y ordenes de servicio."""
    t0 = time.perf_counter()
    resp = client.post(
        f"/api/v1/fleet/units/{UNIDAD_AM104_CRITICO_ID}/predict",
        headers=_headers("gestor_flota"),
    )
    elapsed = time.perf_counter() - t0
    assert resp.status_code == 200
    assert elapsed < 3.0
    data = resp.json()
    assert data["nivel_riesgo"] in ("Alto", "Critico")
    assert set(data["componentes_criticos"].keys()) == {
        "frenos",
        "inyeccion",
        "generador_electrico",
        "enfriamiento",
    }
    assert len(data["factores_explicativos_shap"]) >= 4
    assert len(data["recomendaciones_mantenimiento"]) >= 1


def test_csv_telemetry_upload_y_ranking_y_comparador(client: TestClient) -> None:
    """Valida carga CSV, 3 aliados cercanos, comparador (<=4) y KPIs ejecutivos."""
    csv_content = (
        "temperatura_motor_c,consumo_combustible_km_l,codigos_dtc_obd,"
        "dias_desde_ultimo_mantenimiento,fallas_previas_12m\n"
        "99.5,3.4,\"P0420;P0562\",75,2\n"
    )
    up_resp = client.post(
        f"/api/v1/fleet/units/{UNIDAD_AM102_MEDIO_ID}/telemetry/upload",
        headers=_headers("gestor_flota"),
        files={"file": ("obd_lectura.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")},
    )
    assert up_resp.status_code == 200
    assert len(up_resp.json()["factores_explicativos_shap"]) > 0

    allies_resp = client.get(f"/api/v1/routes/{RUTA_27_ID}/nearest-allies?limit=3")
    assert allies_resp.status_code == 200
    assert len(allies_resp.json()) == 3

    rank_resp = client.get("/api/v1/routes/ranking")
    assert rank_resp.status_code == 200
    assert len(rank_resp.json()) == 5

    cmp_ok = client.get(
        f"/api/v1/routes/compare?ids={RUTA_27_ID},{RUTA_SIERRA_ALTA_ID},{RUTA_COSTA_REMOTA_ID},{RUTA_VALLE_CENTRAL_ID}"
    )
    assert cmp_ok.status_code == 200
    assert cmp_ok.json()["total"] == 4

    cmp_too_many = client.get(
        f"/api/v1/routes/compare?ids={RUTA_27_ID},{RUTA_SIERRA_ALTA_ID},{RUTA_COSTA_REMOTA_ID},{RUTA_VALLE_CENTRAL_ID},{RUTA_NORTE_HISTORICA_ID}"
    )
    assert cmp_too_many.status_code == 400

    kpi_resp = client.get("/api/v1/dashboard/kpis")
    assert kpi_resp.status_code == 200
    assert kpi_resp.json()["total_rutas"] == 5


def test_osrm_fallback_resiliencia() -> None:
    """Cuando OSRM no responde, retorna distancia vial estimada sin fallar."""
    geo_km, road_km, source = estimate_road_distance_km(
        20.87,
        -101.52,
        20.9436,
        -101.4272,
        osrm_base_url="http://127.0.0.1:59999",
        timeout_seconds=0.1,
        fallback_factor=1.22,
        use_osrm=True,
    )
    assert source == "geodesic_fallback"
    assert road_km == round(geo_km * 1.22, 2)


def test_work_order_item_subsistema_default_y_consistencia_fleet_kpis(
    client: TestClient,
) -> None:
    """WorkOrderItem valida filas sin subsistema y /fleet/units + /dashboard/kpis responden consistentes."""
    item = WorkOrderItem(prioridad="baja", orden="Unidad optima para operacion inmediata")
    assert item.subsistema == "general"

    fleet_resp = client.get("/api/v1/fleet/units", headers=_headers("gestor_flota"))
    assert fleet_resp.status_code == 200
    assert len(fleet_resp.json()) == 6

    kpi_resp = client.get("/api/v1/dashboard/kpis", headers=_headers("direccion_comite"))
    assert kpi_resp.status_code == 200
    kpis = kpi_resp.json()
    assert kpis["total_rutas"] == 5
    assert kpis["rutas_listas_handoff"] >= 1
    assert sum(kpis["salud_flota_distribucion"].values()) == 6
    assert kpis["roi_estimado"]["ahorro_preventivo_mxn"] >= 85000
    assert kpis["roi_estimado"]["rescates_evitados_anual"] >= 1


def test_disponibilidad_coherencia_reasignacion_simulador_recomendador_y_geometria(
    client: TestClient,
) -> None:
    """Valida bloqueo de unidades no disponibles, reasignacion sin duplicados, What-If, recomendador y road-geometry."""
    # 1. Bloquear asignacion de unidad Bloqueada (AM-104) o en Mantenimiento (AB-202) aunque este <= 50 km
    for blocked_unit in (UNIDAD_AM104_CRITICO_ID, UNIDAD_AB202_ALTO_ID):
        resp = client.post(
            f"/api/v1/fleet/routes/{RUTA_27_ID}/assign-unit",
            headers=_headers("gestor_flota"),
            json={"id_unidad": blocked_unit},
        )
        assert resp.status_code == 422
        assert resp.json()["detail"]["regla_violada"] == "DISPONIBILIDAD"

    # 2. Advertencia operativa si se evalua Autobus (AB-201) para ruta educativa
    chk = client.post(
        "/api/v1/fleet/compatibility/check",
        headers=_headers("gestor_flota"),
        json={"id_ruta": RUTA_27_ID, "id_unidad": UNIDAD_AB201_BAJO_ID},
    )
    assert chk.status_code == 200
    assert chk.json()["compatible"] is True
    assert chk.json()["advertencia_operativa"] is not None

    # 3. Reasignar AB-201 a Ruta Costa Remota libera Valle Central sin duplicar
    move_resp = client.post(
        f"/api/v1/fleet/routes/{RUTA_COSTA_REMOTA_ID}/assign-unit",
        headers=_headers("gestor_flota"),
        json={"id_unidad": UNIDAD_AB201_BAJO_ID},
    )
    assert move_resp.status_code == 200
    valle = client.get(f"/api/v1/routes/{RUTA_VALLE_CENTRAL_ID}").json()["ruta"]
    assert valle["id_unidad_preasignada"] is None

    # 4. Recomendador de unidades prioriza AM-101 (Aula Movil Bajo) para Ruta 27
    rec_resp = client.get(f"/api/v1/routes/{RUTA_27_ID}/recommended-units")
    assert rec_resp.status_code == 200
    rec_list = rec_resp.json()
    assert len(rec_list) == 6
    assert rec_list[0]["compatible"] is True
    assert rec_list[0]["numero_economico"] == "AM-101"

    # 5. Simulador What-If (no persiste en BD)
    before_temp = client.get("/api/v1/fleet/units").json()[0]["ultima_telemetria"]["temperatura_motor_c"]
    sim_resp = client.post(
        f"/api/v1/fleet/units/{UNIDAD_AM101_BAJO_ID}/simulate",
        json={
            "temperatura_motor_c": 116.0,
            "consumo_combustible_km_l": 2.1,
            "codigos_dtc_obd": [{"codigo": "P0217", "severidad": "critica", "subsistema": "enfriamiento"}],
            "dias_desde_ultimo_mantenimiento": 150,
            "fallas_previas_12m": 3,
        },
    )
    assert sim_resp.status_code == 200
    assert sim_resp.json()["nivel_riesgo"] in ("Alto", "Critico")
    assert len(sim_resp.json()["factores_explicativos_shap"]) > 0
    after_temp = client.get("/api/v1/fleet/units").json()[0]["ultima_telemetria"]["temperatura_motor_c"]
    assert before_temp == after_temp

    # 6. Geometria carretera devuelve polilineas validas hacia aliados
    geom_resp = client.get(f"/api/v1/routes/{RUTA_27_ID}/road-geometry?limit=3&use_osrm=false")
    assert geom_resp.status_code == 200
    geoms = geom_resp.json()
    assert len(geoms) == 3
    assert len(geoms[0]["coordinates"]) >= 2


def test_copilot_status_y_respuestas_deterministas_con_datos_vivos(
    client: TestClient,
    monkeypatch,
) -> None:
    """Valida /copilot/status y respuestas grounded en vivo para bloqueo RN-01 y pitch ROI."""
    st_resp = client.get("/api/v1/copilot/status")
    assert st_resp.status_code == 200
    st = st_resp.json()
    assert isinstance(st["gemini_configured"], bool)
    assert st["active_mode"] in ("gemini", "deterministic")

    # Probar motor determinístico sin consumir llamadas HTTP externas durante pytest
    monkeypatch.setattr("app.routers.copilot._has_gemini_key", lambda: (False, "routix-rules-v1"))

    veto_resp = client.post(
        "/api/v1/copilot/ask",
        json={"question": "¿Por qué está bloqueada Ruta Sierra Alta?"},
    )
    assert veto_resp.status_code == 200
    veto_data = veto_resp.json()
    assert veto_data["mode"] == "deterministic"
    assert "Sierra Alta" in veto_data["answer"]
    assert "RN-01" in veto_data["answer"]
    assert any("/triangulo" in a["href"] for a in veto_data["actions"])

    pitch_resp = client.post(
        "/api/v1/copilot/ask",
        json={"question": "Generar pitch de 30 segundos con ROI"},
    )
    assert pitch_resp.status_code == 200
    pitch_data = pitch_resp.json()
    assert "MXN" in pitch_data["answer"]
    assert len(pitch_data["highlights"]) >= 2
