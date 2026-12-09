-- ==============================================================================
-- TRAXI Pre-Route + FleetPredict
-- Seed Data Demo (Mexico) — Escenarios reproducibles para RN-01 a RN-06
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. 5 Usuarios Demo RBAC (1 por cada perfil del SRS)
-- ------------------------------------------------------------------------------
INSERT INTO perfil_usuario (id_usuario, email, nombre_completo, rol)
VALUES
    ('11111111-1111-4111-8111-111111111101', 'planeador@traxion.demo', 'Sofia Mendoza (Planeador de Rutas)', 'planeador_rutas'),
    ('11111111-1111-4111-8111-111111111102', 'seguridad@traxion.demo', 'Carlos Herrera (Responsable de Seguridad)', 'responsable_seguridad'),
    ('11111111-1111-4111-8111-111111111103', 'flota@traxion.demo', 'Alejandro Vega (Gestor de Flota)', 'gestor_flota'),
    ('11111111-1111-4111-8111-111111111104', 'enlace@traxion.demo', 'Mariana Torres (Enlace Institucional)', 'enlace_institucional'),
    ('11111111-1111-4111-8111-111111111105', 'direccion@traxion.demo', 'Roberto Salinas (Direccion / Comite)', 'direccion_comite')
ON CONFLICT (id_usuario) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. 8 Bases TRAXION y Aliados Operativos en Mexico
-- ------------------------------------------------------------------------------
INSERT INTO aliado_soporte (id_aliado, nombre, tipo, ubicacion_punto, radio_cobertura_km, capacidades, contacto)
VALUES
    (
        '22222222-2222-4222-8222-222222222201',
        'Base TRAXION Silao Guanajuato',
        'Base TRAXION',
        ST_GeogFromText('SRID=4326;POINT(-101.4272 20.9436)'),
        45.00,
        '{"bahias_servicio": 8, "grua_pesada": true, "patio_resguardo": true, "horario": "24/7"}'::jsonb,
        'base.silao@traxion.demo · +52 472 555 0101'
    ),
    (
        '22222222-2222-4222-8222-222222222202',
        'Taller Homologado Leon Bajio',
        'Taller Mecanico',
        ST_GeogFromText('SRID=4326;POINT(-101.6820 21.1220)'),
        40.00,
        '{"frenos_abs": true, "diagnostico_obd2": true, "generador_aula": true}'::jsonb,
        'taller.leon@aliados.demo · +52 477 555 0102'
    ),
    (
        '22222222-2222-4222-8222-222222222203',
        'Base TRAXION Cuautitlan EdoMex',
        'Base TRAXION',
        ST_GeogFromText('SRID=4326;POINT(-99.1815 19.6710)'),
        55.00,
        '{"bahias_servicio": 14, "grua_pesada": true, "patio_resguardo": true, "almacen_refacciones": true}'::jsonb,
        'base.cuautitlan@traxion.demo · +52 55 5555 0103'
    ),
    (
        '22222222-2222-4222-8222-222222222204',
        'Taller Aliado Guadalajara El Salto',
        'Taller Mecanico',
        ST_GeogFromText('SRID=4326;POINT(-103.1820 20.5210)'),
        45.00,
        '{"motor_diesel": true, "enfriamiento": true, "suspension": true}'::jsonb,
        'taller.elsalto@aliados.demo · +52 33 5555 0104'
    ),
    (
        '22222222-2222-4222-8222-222222222205',
        'Base TRAXION Veracruz Puerto',
        'Base TRAXION',
        ST_GeogFromText('SRID=4326;POINT(-96.1342 19.1738)'),
        80.00,
        '{"bahias_servicio": 6, "grua_pesada": true, "asistencia_carretera": true}'::jsonb,
        'base.veracruz@traxion.demo · +52 229 555 0105'
    ),
    (
        '22222222-2222-4222-8222-222222222206',
        'Taller Aliado Villahermosa Tabasco',
        'Taller Mecanico',
        ST_GeogFromText('SRID=4326;POINT(-92.9475 17.9895)'),
        45.00,
        '{"clima_tropical": true, "electrico_aula": true, "frenos_abs": true}'::jsonb,
        'taller.tabasco@aliados.demo · +52 993 555 0106'
    ),
    (
        '22222222-2222-4222-8222-222222222207',
        'Conectividad Satelital Starlink Bajio',
        'Conectividad',
        ST_GeogFromText('SRID=4326;POINT(-100.7452 20.9144)'),
        95.00,
        '{"enlace_satelital_mbps": 120, "soporte_en_sitio": true}'::jsonb,
        'noc.satelital@aliados.demo · +52 415 555 0107'
    ),
    (
        '22222222-2222-4222-8222-222222222208',
        'Energia Solar y Generadores Centro',
        'Energia',
        ST_GeogFromText('SRID=4326;POINT(-100.3899 20.5888)'),
        90.00,
        '{"planta_respaldo_kw": 15, "bancos_litio": true}'::jsonb,
        'energia.centro@aliados.demo · +52 442 555 0108'
    )
ON CONFLICT (id_aliado) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3. 6 Unidades de Flota + Telemetria OBD-II SAE J2012 + Predicciones FleetPredict
-- ------------------------------------------------------------------------------
INSERT INTO unidad_flota (id_unidad, numero_economico, tipo_unidad, anio_modelo, kilometraje_actual, horas_operacion_total, estatus_disponibilidad)
VALUES
    ('33333333-3333-4333-8333-333333333301', 'AM-101', 'Aula Movil', 2023, 42500, 1150, 'Asignada'),
    ('33333333-3333-4333-8333-333333333302', 'AM-102', 'Aula Movil', 2022, 98400, 2840, 'Disponible'),
    ('33333333-3333-4333-8333-333333333303', 'AM-103', 'Aula Movil', 2020, 184200, 5920, 'Disponible'),
    ('33333333-3333-4333-8333-333333333304', 'AM-104', 'Aula Movil', 2019, 241600, 7800, 'Bloqueada'),
    ('33333333-3333-4333-8333-333333333305', 'AB-201', 'Autobus de Transporte', 2024, 28900, 890, 'Disponible'),
    ('33333333-3333-4333-8333-333333333306', 'AB-202', 'Autobus de Transporte', 2021, 152000, 4600, 'Mantenimiento')
ON CONFLICT (id_unidad) DO NOTHING;

INSERT INTO telemetria_obd (id_lectura, id_unidad, fecha_lectura, temperatura_motor_c, consumo_combustible_km_l, codigos_dtc_obd, dias_desde_ultimo_mantenimiento, fallas_previas_12m)
VALUES
    (
        '44444444-4444-4444-8444-444444444401',
        '33333333-3333-4333-8333-333333333301',
        NOW() - INTERVAL '2 days',
        88.50, 4.60, '[]'::jsonb, 18, 0
    ),
    (
        '44444444-4444-4444-8444-444444444402',
        '33333333-3333-4333-8333-333333333302',
        NOW() - INTERVAL '1 day',
        94.20, 3.85,
        '[{"codigo": "P0420", "severidad": "media", "subsistema": "inyeccion", "descripcion": "Eficiencia catalizador bajo umbral"}]'::jsonb,
        52, 1
    ),
    (
        '44444444-4444-4444-8444-444444444403',
        '33333333-3333-4333-8333-333333333303',
        NOW() - INTERVAL '12 hours',
        106.80, 2.95,
        '[{"codigo": "P0217", "severidad": "critica", "subsistema": "enfriamiento", "descripcion": "Sobretemperatura refrigerante"}, {"codigo": "P0562", "severidad": "alta", "subsistema": "generador_electrico", "descripcion": "Voltaje sistema bajo"}]'::jsonb,
        118, 3
    ),
    (
        '44444444-4444-4444-8444-444444444404',
        '33333333-3333-4333-8333-333333333304',
        NOW() - INTERVAL '6 hours',
        112.40, 2.40,
        '[{"codigo": "P0217", "severidad": "critica", "subsistema": "enfriamiento"}, {"codigo": "C0035", "severidad": "critica", "subsistema": "frenos"}, {"codigo": "P0300", "severidad": "alta", "subsistema": "inyeccion"}]'::jsonb,
        165, 5
    ),
    (
        '44444444-4444-4444-8444-444444444405',
        '33333333-3333-4333-8333-333333333305',
        NOW() - INTERVAL '3 days',
        86.00, 4.90, '[]'::jsonb, 12, 0
    ),
    (
        '44444444-4444-4444-8444-444444444406',
        '33333333-3333-4333-8333-333333333306',
        NOW() - INTERVAL '1 day',
        101.50, 3.10,
        '[{"codigo": "C0035", "severidad": "critica", "subsistema": "frenos"}, {"codigo": "P0300", "severidad": "alta", "subsistema": "inyeccion"}]'::jsonb,
        96, 3
    )
ON CONFLICT (id_lectura) DO NOTHING;

INSERT INTO prediccion_fleetpredict (id_prediccion, id_unidad, probabilidad_falla, nivel_riesgo, componentes_criticos, factores_explicativos_shap, recomendaciones_mantenimiento, fecha_prediccion)
VALUES
    (
        '55555555-5555-4555-8555-555555555501',
        '33333333-3333-4333-8333-333333333301',
        0.1180, 'Bajo',
        '{"frenos": 0.08, "inyeccion": 0.11, "generador_electrico": 0.14, "enfriamiento": 0.09}'::jsonb,
        '[{"feature": "dias_desde_ultimo_mantenimiento", "impacto_shap": -0.18}, {"feature": "kilometraje_actual", "impacto_shap": -0.12}]'::jsonb,
        '[{"prioridad": "baja", "orden": "Mantener programa preventivo regular cada 10,000 km"}]'::jsonb,
        NOW() - INTERVAL '2 days'
    ),
    (
        '55555555-5555-4555-8555-555555555502',
        '33333333-3333-4333-8333-333333333302',
        0.4420, 'Medio',
        '{"frenos": 0.25, "inyeccion": 0.56, "generador_electrico": 0.29, "enfriamiento": 0.34}'::jsonb,
        '[{"feature": "codigos_dtc_media", "impacto_shap": 0.21}, {"feature": "dias_desde_ultimo_mantenimiento", "impacto_shap": 0.14}]'::jsonb,
        '[{"prioridad": "media", "orden": "Inspeccionar sensores O2 y limpieza de inyectores (P0420)"}]'::jsonb,
        NOW() - INTERVAL '1 day'
    ),
    (
        '55555555-5555-4555-8555-555555555503',
        '33333333-3333-4333-8333-333333333303',
        0.7640, 'Alto',
        '{"frenos": 0.42, "inyeccion": 0.51, "generador_electrico": 0.79, "enfriamiento": 0.88}'::jsonb,
        '[{"feature": "temperatura_motor_c", "impacto_shap": 0.38}, {"feature": "codigos_dtc_criticos", "impacto_shap": 0.31}, {"feature": "dias_desde_ultimo_mantenimiento", "impacto_shap": 0.19}]'::jsonb,
        '[{"prioridad": "alta", "orden": "Atender circuito de enfriamiento (P0217) y alternador/baterias del aula (P0562)"}]'::jsonb,
        NOW() - INTERVAL '12 hours'
    ),
    (
        '55555555-5555-4555-8555-555555555504',
        '33333333-3333-4333-8333-333333333304',
        0.9150, 'Critico',
        '{"frenos": 0.92, "inyeccion": 0.81, "generador_electrico": 0.68, "enfriamiento": 0.94}'::jsonb,
        '[{"feature": "codigos_dtc_criticos", "impacto_shap": 0.46}, {"feature": "temperatura_motor_c", "impacto_shap": 0.35}, {"feature": "fallas_previas_12m", "impacto_shap": 0.27}]'::jsonb,
        '[{"prioridad": "critica", "orden": "BLOQUEAR DESPLIEGUE: reemplazo urgente en frenos ABS (C0035) y enfriamiento (P0217)"}]'::jsonb,
        NOW() - INTERVAL '6 hours'
    ),
    (
        '55555555-5555-4555-8555-555555555505',
        '33333333-3333-4333-8333-333333333305',
        0.0840, 'Bajo',
        '{"frenos": 0.06, "inyeccion": 0.08, "generador_electrico": 0.05, "enfriamiento": 0.07}'::jsonb,
        '[{"feature": "anio_modelo", "impacto_shap": -0.22}, {"feature": "kilometraje_actual", "impacto_shap": -0.15}]'::jsonb,
        '[{"prioridad": "baja", "orden": "Unidad optima para operacion inmediata"}]'::jsonb,
        NOW() - INTERVAL '3 days'
    ),
    (
        '55555555-5555-4555-8555-555555555506',
        '33333333-3333-4333-8333-333333333306',
        0.7280, 'Alto',
        '{"frenos": 0.89, "inyeccion": 0.78, "generador_electrico": 0.31, "enfriamiento": 0.62}'::jsonb,
        '[{"feature": "codigos_dtc_criticos", "impacto_shap": 0.39}, {"feature": "fallas_previas_12m", "impacto_shap": 0.22}]'::jsonb,
        '[{"prioridad": "alta", "orden": "Calibrar sensor ABS delantero izquierdo (C0035) y afinar inyeccion (P0300)"}]'::jsonb,
        NOW() - INTERVAL '1 day'
    )
ON CONFLICT (id_prediccion) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. 5 Rutas Candidatas (RN-01, RN-02, RN-04, Condicionada y Lista para Handoff)
-- ------------------------------------------------------------------------------
INSERT INTO ruta_candidata (
    id_ruta, nombre, tipo_operacion, estado, municipio, localidad,
    geometria_punto, poblacion_objetivo, rezago_educativo_pct, duracion_meses,
    estatus_flujo, puntaje_global, fecha_dictamen, fecha_inicio_despliegue,
    creado_por, id_unidad_preasignada
)
VALUES
    -- 1) Lista para Handoff a TRAXI (Verde, <90d, soporte ~12.6 km, unidad AM-101 riesgo Bajo)
    (
        '66666666-6666-4666-8666-666666666601',
        'Ruta 27 - Comunidad Rural Guanajuato',
        'educativa',
        'Guanajuato',
        'Irapuato',
        'Aldama',
        ST_GeogFromText('SRID=4326;POINT(-101.5200 20.8700)'),
        680,
        34.50,
        6,
        'Aprobada',
        89.50,
        NOW() - INTERVAL '12 days',
        NULL,
        '11111111-1111-4111-8111-111111111101',
        '33333333-3333-4333-8333-333333333301'
    ),
    -- 2) RN-01 Veto Automatico: score > 78 pero sin patio nocturno en alerta Alto
    (
        '66666666-6666-4666-8666-666666666602',
        'Ruta Sierra Alta',
        'educativa',
        'Guanajuato',
        'Guanajuato',
        'Santa Rosa de Lima',
        ST_GeogFromText('SRID=4326;POINT(-101.2500 21.0200)'),
        520,
        41.20,
        8,
        'Rechazada',
        81.40,
        NOW() - INTERVAL '5 days',
        NULL,
        '11111111-1111-4111-8111-111111111101',
        NULL
    ),
    -- 3) RN-02 Bloqueo mecanico: ~72.0 km de Base TRAXION Veracruz Puerto (>50 km)
    (
        '66666666-6666-4666-8666-666666666603',
        'Ruta Costa Remota',
        'educativa',
        'Veracruz',
        'Alvarado',
        'Punta Arenas Sur',
        ST_GeogFromText('SRID=4326;POINT(-95.6200 18.7450)'),
        430,
        38.80,
        6,
        'En Revision',
        77.20,
        NULL,
        NULL,
        '11111111-1111-4111-8111-111111111101',
        NULL
    ),
    -- 4) Condicionada / Amarillo por permiso municipal en tramite
    (
        '66666666-6666-4666-8666-666666666604',
        'Ruta Valle Central',
        'corporativa',
        'Estado de Mexico',
        'Tepotzotlan',
        'Parque Industrial Norte',
        ST_GeogFromText('SRID=4326;POINT(-99.2230 19.7130)'),
        890,
        14.10,
        12,
        'Condicionada',
        74.00,
        NOW() - INTERVAL '8 days',
        NULL,
        '11111111-1111-4111-8111-111111111101',
        '33333333-3333-4333-8333-333333333305'
    ),
    -- 5) RN-04 (>90 dias sin despliegue fisico: 96 dias desde dictamen)
    (
        '66666666-6666-4666-8666-666666666605',
        'Ruta Norte Historica',
        'educativa',
        'Jalisco',
        'Tlajomulco de Zuniga',
        'San Sebastian el Grande',
        ST_GeogFromText('SRID=4326;POINT(-103.3200 20.5800)'),
        610,
        29.40,
        6,
        'Aprobada',
        84.10,
        NOW() - INTERVAL '96 days',
        NULL,
        '11111111-1111-4111-8111-111111111101',
        '33333333-3333-4333-8333-333333333302'
    )
ON CONFLICT (id_ruta) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 5. Checklists de Seguridad y Resguardo
-- ------------------------------------------------------------------------------
INSERT INTO checklist_seguridad_resguardo (
    id_checklist, id_ruta, nivel_alerta_estatal, tiene_patio_nocturno,
    tiene_muros_perimetrales, tiene_iluminacion, tiene_camaras_perimetrales,
    vigilancia_confirmada, apropiacion_comunitaria_score, evidencia_urls, actualizado_por
)
VALUES
    (
        '77777777-7777-4777-8777-777777777701',
        '66666666-6666-4666-8666-666666666601',
        'Medio', true, true, true, true, true, 92.00,
        '["https://storage.traxion.demo/evidencias-traxi/ruta27-patio.jpg"]'::jsonb,
        '11111111-1111-4111-8111-111111111102'
    ),
    (
        '77777777-7777-4777-8777-777777777702',
        '66666666-6666-4666-8666-666666666602',
        'Alto', false, false, true, false, false, 84.00,
        '[]'::jsonb,
        '11111111-1111-4111-8111-111111111102'
    ),
    (
        '77777777-7777-4777-8777-777777777703',
        '66666666-6666-4666-8666-666666666603',
        'Medio', true, true, true, false, true, 81.00,
        '["https://storage.traxion.demo/evidencias-traxi/costa-patio.jpg"]'::jsonb,
        '11111111-1111-4111-8111-111111111102'
    ),
    (
        '77777777-7777-4777-8777-777777777704',
        '66666666-6666-4666-8666-666666666604',
        'Bajo', true, true, true, true, true, 79.00,
        '["https://storage.traxion.demo/evidencias-traxi/valle-patio.jpg"]'::jsonb,
        '11111111-1111-4111-8111-111111111102'
    ),
    (
        '77777777-7777-4777-8777-777777777705',
        '66666666-6666-4666-8666-666666666605',
        'Bajo', true, true, true, true, true, 88.00,
        '["https://storage.traxion.demo/evidencias-traxi/norte-patio.jpg"]'::jsonb,
        '11111111-1111-4111-8111-111111111102'
    )
ON CONFLICT (id_ruta) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 6. Convenios Institucionales (INEA / INAEBA / Permisos Municipales)
-- ------------------------------------------------------------------------------
INSERT INTO convenio_institucional (
    id_convenio, id_ruta, entidad_educativa, estatus_convenio_educativo,
    permiso_municipal_estatus, aliados_locales_vinculados, fecha_vigencia,
    documento_url, actualizado_por
)
VALUES
    (
        '88888888-8888-4888-8888-888888888801',
        '66666666-6666-4666-8666-666666666601',
        'INAEBA', 'Firmado', 'Aprobado',
        '[{"nombre": "Presidencia Municipal Irapuato", "contacto": "enlace.edu@irapuato.gob.mx"}]'::jsonb,
        CURRENT_DATE + INTERVAL '180 days',
        'https://storage.traxion.demo/evidencias-traxi/convenio-inaeba-ruta27.pdf',
        '11111111-1111-4111-8111-111111111104'
    ),
    (
        '88888888-8888-4888-8888-888888888802',
        '66666666-6666-4666-8666-666666666602',
        'INAEBA', 'Firmado', 'Aprobado',
        '[{"nombre": "Comite Comunitario Santa Rosa", "contacto": "comite@santarosa.org"}]'::jsonb,
        CURRENT_DATE + INTERVAL '150 days',
        'https://storage.traxion.demo/evidencias-traxi/convenio-sierra.pdf',
        '11111111-1111-4111-8111-111111111104'
    ),
    (
        '88888888-8888-4888-8888-888888888803',
        '66666666-6666-4666-8666-666666666603',
        'INEA', 'Firmado', 'Aprobado',
        '[{"nombre": "Ayuntamiento de Alvarado", "contacto": "cabildo@alvarado.gob.mx"}]'::jsonb,
        CURRENT_DATE + INTERVAL '210 days',
        'https://storage.traxion.demo/evidencias-traxi/convenio-costa.pdf',
        '11111111-1111-4111-8111-111111111104'
    ),
    (
        '88888888-8888-4888-8888-888888888804',
        '66666666-6666-4666-8666-666666666604',
        'Otro', 'Firmado', 'En Tramite',
        '[{"nombre": "Parque Industrial Tepotzotlan", "contacto": "operaciones@pinorte.mx"}]'::jsonb,
        CURRENT_DATE + INTERVAL '365 days',
        'https://storage.traxion.demo/evidencias-traxi/oficio-valle.pdf',
        '11111111-1111-4111-8111-111111111104'
    ),
    (
        '88888888-8888-4888-8888-888888888805',
        '66666666-6666-4666-8666-666666666605',
        'INEA', 'Firmado', 'Aprobado',
        '[{"nombre": "Delegacion INEA Jalisco", "contacto": "jalisco@inea.gob.mx"}]'::jsonb,
        CURRENT_DATE + INTERVAL '90 days',
        'https://storage.traxion.demo/evidencias-traxi/convenio-norte.pdf',
        '11111111-1111-4111-8111-111111111104'
    )
ON CONFLICT (id_ruta) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 7. Evaluaciones del Triangulo No Negociable
-- ------------------------------------------------------------------------------
INSERT INTO evaluacion_triangulo (
    id_evaluacion, id_ruta, score_seguridad, score_soporte_tecnico,
    score_institucional, score_factores_externos, tiene_veto_activo,
    detalle_veto, semaforo, evaluado_por, fecha_evaluacion
)
VALUES
    (
        '99999999-9999-4999-8999-999999999901',
        '66666666-6666-4666-8666-666666666601',
        91.00, 88.50, 92.00, 81.00, false, '[]'::jsonb, 'Verde',
        '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '12 days'
    ),
    (
        '99999999-9999-4999-8999-999999999902',
        '66666666-6666-4666-8666-666666666602',
        69.00, 87.00, 92.00, 81.50, true,
        '[{"regla": "RN-01", "bloqueante": "SEGURIDAD_PATIO_ALTA_ALERTA", "mensaje": "Alerta estatal Alto sin patio de resguardo nocturno perimetralmente seguro."}]'::jsonb,
        'Rojo',
        '11111111-1111-4111-8111-111111111102', NOW() - INTERVAL '5 days'
    ),
    (
        '99999999-9999-4999-8999-999999999903',
        '66666666-6666-4666-8666-666666666603',
        78.00, 68.00, 86.00, 79.00, false, '[]'::jsonb, 'Verde',
        '11111111-1111-4111-8111-111111111101', NOW() - INTERVAL '3 days'
    ),
    (
        '99999999-9999-4999-8999-999999999904',
        '66666666-6666-4666-8666-666666666604',
        86.00, 91.00, 42.00, 61.00, true,
        '[{"regla": "RN-01", "bloqueante": "PERMISO_MUNICIPAL_PENDIENTE", "mensaje": "Permiso municipal de estacionamiento en tramite (no aprobado)."}]'::jsonb,
        'Amarillo',
        '11111111-1111-4111-8111-111111111104', NOW() - INTERVAL '8 days'
    ),
    (
        '99999999-9999-4999-8999-999999999905',
        '66666666-6666-4666-8666-666666666605',
        85.00, 84.00, 86.00, 77.00, false, '[]'::jsonb, 'Verde',
        '11111111-1111-4111-8111-111111111105', NOW() - INTERVAL '96 days'
    )
ON CONFLICT (id_evaluacion) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 8. Bitacora de Decisiones Inicial (Inmutable — RN-03)
-- ------------------------------------------------------------------------------
INSERT INTO bitacora_decision (
    id_bitacora, id_ruta, id_unidad_asignada, estado_anterior, estado_nuevo,
    motivo_categoria, justificacion_detalle, snapshot_puntajes,
    usuario_responsable, "timestamp", handoff_traxi_enviado
)
VALUES
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
        '66666666-6666-4666-8666-666666666601',
        '33333333-3333-4333-8333-333333333301',
        'En Revision',
        'Aprobada',
        'Dictamen Favorable Comite',
        'Triangulo No Negociable en Verde (89.50/100), convenio INAEBA firmado, patio nocturno certificado y unidad AM-101 con riesgo Bajo.',
        '{"puntaje_global": 89.50, "seguridad": 91.00, "soporte_tecnico": 88.50, "institucional": 92.00, "veto": false}'::jsonb,
        '11111111-1111-4111-8111-111111111105',
        NOW() - INTERVAL '12 days',
        false
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
        '66666666-6666-4666-8666-666666666602',
        NULL,
        'En Evaluacion',
        'Rechazada',
        'RN-01 Veto Preventivo Seguridad',
        'Aunque el promedio aritmetico supera 75/100 (81.40), la localidad tiene alerta estatal Alto sin patio de pernocta seguro.',
        '{"puntaje_global": 81.40, "seguridad": 69.00, "soporte_tecnico": 87.00, "institucional": 92.00, "veto": true}'::jsonb,
        '11111111-1111-4111-8111-111111111102',
        NOW() - INTERVAL '5 days',
        false
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
        '66666666-6666-4666-8666-666666666605',
        '33333333-3333-4333-8333-333333333302',
        'En Revision',
        'Aprobada',
        'Dictamen Favorable Historico',
        'Expediente aprobado inicialmente hace 96 dias pendiente de arranque operativo.',
        '{"puntaje_global": 84.10, "seguridad": 85.00, "soporte_tecnico": 84.00, "institucional": 86.00, "veto": false}'::jsonb,
        '11111111-1111-4111-8111-111111111105',
        NOW() - INTERVAL '96 days',
        false
    )
ON CONFLICT (id_bitacora) DO NOTHING;
