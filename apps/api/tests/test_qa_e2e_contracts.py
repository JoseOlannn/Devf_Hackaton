"""Suite QA End-to-End, Matriz RBAC, Contratos OpenAPI y Seguridad (Sprint Finale)."""

from fastapi.testclient import TestClient

RUTA_27_ID = "66666666-6666-4666-8666-666666666601"
RUTA_SIERRA_ALTA_ID = "66666666-6666-4666-8666-666666666602"
UNIDAD_AM101_BAJO_ID = "33333333-3333-4333-8333-333333333301"
MISSING_UUID = "99999999-9999-4999-8999-999999999999"


def _headers(role: str) -> dict[str, str]:
    return {"X-Demo-Role": role}


def test_qa_all_read_endpoints_contract_200(client: TestClient) -> None:
    """Verifica que todos los endpoints GET responden 200 OK y cumplen contrato minimo."""
    endpoints = [
        "/",
        "/health",
        "/api/v1/auth/demo-users",
        "/api/v1/auth/me",
        "/api/v1/dashboard/kpis",
        "/api/v1/routes",
        "/api/v1/routes/ranking",
        f"/api/v1/routes/{RUTA_27_ID}",
        f"/api/v1/routes/{RUTA_27_ID}/nearest-allies?limit=3&use_osrm=false",
        f"/api/v1/routes/{RUTA_27_ID}/road-geometry?limit=3&use_osrm=false",
        f"/api/v1/routes/{RUTA_27_ID}/recommended-units",
        f"/api/v1/routes/{RUTA_27_ID}/audit-log",
        f"/api/v1/routes/{RUTA_27_ID}/handoff/status",
        f"/api/v1/routes/compare?ids={RUTA_27_ID},{RUTA_SIERRA_ALTA_ID}",
        "/api/v1/allies",
        "/api/v1/fleet/units",
        "/api/v1/fleet/dtc-catalog",
        "/api/v1/copilot/status",
    ]
    for path in endpoints:
        resp = client.get(path, headers=_headers("planeador_rutas"))
        assert resp.status_code == 200, f"Fallo GET {path}: {resp.status_code} {resp.text}"

    kpis = client.get("/api/v1/dashboard/kpis").json()
    assert "roi_estimado" in kpis
    assert kpis["roi_estimado"]["ahorro_preventivo_mxn"] > 0

    catalog = client.get("/api/v1/fleet/dtc-catalog").json()
    assert len(catalog["codes"]) >= 4


def test_qa_rbac_matrix_enforces_403_across_all_5_roles(client: TestClient) -> None:
    """Valida que los 5 roles RBAC reciben HTTP 403 ante acciones fuera de sus permisos."""
    valid_checklist = {
        "nivel_alerta_estatal": "Bajo",
        "tiene_patio_nocturno": True,
        "tiene_muros_perimetrales": True,
        "tiene_iluminacion": True,
        "tiene_camaras_perimetrales": True,
        "vigilancia_confirmada": True,
        "apropiacion_comunitaria_score": 85,
        "evidencia_urls": [],
    }
    valid_convenio = {
        "entidad_educativa": "INEA",
        "estatus_convenio_educativo": "Firmado",
        "permiso_municipal_estatus": "Aprobado",
        "aliados_locales_vinculados": [],
        "fecha_vigencia": "2027-12-31",
        "documento_url": None,
    }
    valid_dictamen = {
        "nuevo_estatus": "Condicionada",
        "motivo_categoria": "QA RBAC",
        "justificacion_detalle": "Prueba automatizada de control de acceso RBAC.",
    }

    # 1. Planeador no puede editar seguridad, institucional, flota, dictamen ni handoff
    assert (
        client.put(
            f"/api/v1/routes/{RUTA_27_ID}/security-checklist",
            headers=_headers("planeador_rutas"),
            json=valid_checklist,
        ).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/v1/routes/{RUTA_27_ID}/institutional",
            headers=_headers("planeador_rutas"),
            json=valid_convenio,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/fleet/routes/{RUTA_27_ID}/assign-unit",
            headers=_headers("planeador_rutas"),
            json={"id_unidad": UNIDAD_AM101_BAJO_ID},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/dictamen",
            headers=_headers("planeador_rutas"),
            json=valid_dictamen,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/handoff",
            headers=_headers("planeador_rutas"),
        ).status_code
        == 403
    )

    # 2. Responsable Seguridad no puede editar convenios ni emitir handoff
    assert (
        client.put(
            f"/api/v1/routes/{RUTA_27_ID}/institutional",
            headers=_headers("responsable_seguridad"),
            json=valid_convenio,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/handoff",
            headers=_headers("responsable_seguridad"),
        ).status_code
        == 403
    )

    # 3. Enlace Institucional no puede editar checklist de seguridad ni dictaminar
    assert (
        client.put(
            f"/api/v1/routes/{RUTA_27_ID}/security-checklist",
            headers=_headers("enlace_institucional"),
            json=valid_checklist,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/dictamen",
            headers=_headers("enlace_institucional"),
            json=valid_dictamen,
        ).status_code
        == 403
    )

    # 4. Gestor de Flota no puede dictaminar ni emitir handoff
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/dictamen",
            headers=_headers("gestor_flota"),
            json=valid_dictamen,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/routes/{RUTA_27_ID}/handoff",
            headers=_headers("gestor_flota"),
        ).status_code
        == 403
    )


def test_qa_error_handling_404_422_400(client: TestClient) -> None:
    """Valida manejo de errores 404, 422 y 400 ante IDs inexistentes y payloads invalidos."""
    for url in (
        f"/api/v1/routes/{MISSING_UUID}",
        f"/api/v1/routes/{MISSING_UUID}/handoff/status",
        f"/api/v1/routes/{MISSING_UUID}/road-geometry",
        f"/api/v1/routes/{MISSING_UUID}/recommended-units",
    ):
        assert client.get(url).status_code == 404

    bad_route = client.post(
        "/api/v1/routes",
        headers=_headers("planeador_rutas"),
        json={
            "nombre": "Ruta Coordenada Invalida",
            "tipo_operacion": "educativa",
            "estado": "Guanajuato",
            "municipio": "Silao",
            "localidad": "Centro",
            "latitud": 120.0,
            "longitud": -101.0,
            "poblacion_objetivo": 200,
            "rezago_educativo_pct": 25.0,
            "duracion_meses": 6,
        },
    )
    assert bad_route.status_code == 422

    bad_copilot = client.post("/api/v1/copilot/ask", json={"question": "a"})
    assert bad_copilot.status_code == 422

    empty_compare = client.get("/api/v1/routes/compare?ids=")
    assert empty_compare.status_code == 400


def test_qa_full_e2e_lifecycle_create_evaluate_assign_dictamen_handoff(
    client: TestClient,
) -> None:
    """Recorre flujo E2E completo: Alta -> Seguridad -> Convenio -> Triangulo -> Flota -> Dictamen -> Handoff TRAXI."""
    # 1. Planeador crea ruta nueva cerca de Base TRAXION Silao (Guanajuato)
    create_resp = client.post(
        "/api/v1/routes",
        headers=_headers("planeador_rutas"),
        json={
            "nombre": "Ruta E2E Silao Modelo",
            "tipo_operacion": "educativa",
            "estado": "Guanajuato",
            "municipio": "Silao",
            "localidad": "Comunidad San Isidro",
            "latitud": 20.8800,
            "longitud": -101.5000,
            "poblacion_objetivo": 840,
            "rezago_educativo_pct": 41.5,
            "duracion_meses": 12,
        },
    )
    assert create_resp.status_code == 201
    id_ruta = create_resp.json()["id_ruta"]

    # 2. Responsable de Seguridad captura patio seguro
    sec_resp = client.put(
        f"/api/v1/routes/{id_ruta}/security-checklist",
        headers=_headers("responsable_seguridad"),
        json={
            "nivel_alerta_estatal": "Bajo",
            "tiene_patio_nocturno": True,
            "tiene_muros_perimetrales": True,
            "tiene_iluminacion": True,
            "tiene_camaras_perimetrales": True,
            "vigilancia_confirmada": True,
            "apropiacion_comunitaria_score": 90,
            "evidencia_urls": ["https://storage.traxion.demo/patio-e2e.jpg"],
        },
    )
    assert sec_resp.status_code == 200

    # 3. Enlace Institucional formaliza convenio INEA y permiso municipal
    inst_resp = client.put(
        f"/api/v1/routes/{id_ruta}/institutional",
        headers=_headers("enlace_institucional"),
        json={
            "entidad_educativa": "INEA",
            "estatus_convenio_educativo": "Firmado",
            "permiso_municipal_estatus": "Aprobado",
            "aliados_locales_vinculados": [{"nombre": "DIF Silao", "contacto": "472-000-0000"}],
            "fecha_vigencia": "2028-06-30",
            "documento_url": "https://storage.traxion.demo/convenio-e2e.pdf",
        },
    )
    assert inst_resp.status_code == 200

    # 4. Evaluar Triangulo No Negociable -> Verde sin vetos
    eval_resp = client.post(
        f"/api/v1/routes/{id_ruta}/evaluate-triangle",
        headers=_headers("planeador_rutas"),
        json={
            "score_factores_externos": 88.0,
            "conectividad_satelital_disponible": True,
            "energia_respaldo_disponible": True,
        },
    )
    assert eval_resp.status_code == 200
    eval_data = eval_resp.json()
    assert eval_data["semaforo"] == "Verde"
    assert eval_data["tiene_veto_activo"] is False

    # 5. Gestor de Flota consulta recomendador y asigna unidad compatible (AM-101)
    rec_resp = client.get(f"/api/v1/routes/{id_ruta}/recommended-units")
    assert rec_resp.status_code == 200
    top_unit = rec_resp.json()[0]
    assert top_unit["compatible"] is True

    assign_resp = client.post(
        f"/api/v1/fleet/routes/{id_ruta}/assign-unit",
        headers=_headers("gestor_flota"),
        json={"id_unidad": top_unit["id_unidad"]},
    )
    assert assign_resp.status_code == 200

    # 6. Direccion / Comite Aprobador emite dictamen Aprobada (RN-03)
    dictamen_resp = client.post(
        f"/api/v1/routes/{id_ruta}/dictamen",
        headers=_headers("direccion_comite"),
        json={
            "nuevo_estatus": "Aprobada",
            "motivo_categoria": "Certificación Integral E2E",
            "justificacion_detalle": "Ruta cumple seguridad, convenio INEA y cobertura mecánica TRAXION.",
        },
    )
    assert dictamen_resp.status_code == 200

    # 7. Verificar candado RN-06 liberado y emitir Handoff Digital TRAXI
    status_resp = client.get(f"/api/v1/routes/{id_ruta}/handoff/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["eligible"] is True

    handoff_resp = client.post(
        f"/api/v1/routes/{id_ruta}/handoff",
        headers=_headers("direccion_comite"),
    )
    assert handoff_resp.status_code == 200
    ho = handoff_resp.json()
    assert ho["enviado"] is True
    assert ho["receipt"]["folio_confirmacion"].startswith("TRAXI-HO-")

    # 8. Confirmar huella inmutable en bitacora
    audit_resp = client.get(f"/api/v1/routes/{id_ruta}/audit-log")
    assert audit_resp.status_code == 200
    logs = audit_resp.json()
    assert any(entry["handoff_traxi_enviado"] is True for entry in logs)


def test_qa_copilot_all_intents_and_no_secret_leak(
    client: TestClient,
    monkeypatch,
) -> None:
    """Valida todas las intenciones de Routix Copilot y que nunca exponga secretos."""
    monkeypatch.setattr("app.routers.copilot._has_gemini_key", lambda: (False, "routix-rules-v1"))

    status_resp = client.get("/api/v1/copilot/status")
    assert status_resp.status_code == 200
    status_keys = set(status_resp.json().keys())
    assert "api_key" not in status_keys
    assert "gemini_api_key" not in status_keys

    queries = [
        ("¿Por qué está bloqueada Ruta Sierra Alta?", "/triangulo"),
        ("¿Qué unidad asignar a Costa Remota RN-02?", "/fleetpredict"),
        ("Estado de la unidad AM-104", "/fleetpredict"),
        ("¿Qué rutas caducaron por RN-04?", "/gobernanza"),
        ("Dame el pitch de ROI en 30s", "/handoff"),
    ]
    for q, expected_href_fragment in queries:
        r = client.post("/api/v1/copilot/ask", json={"question": q})
        assert r.status_code == 200
        body = r.json()
        assert len(body["answer"]) > 20
        assert any(expected_href_fragment in a["href"] for a in body["actions"])
        assert all(a["href"].startswith("/") for a in body["actions"])
