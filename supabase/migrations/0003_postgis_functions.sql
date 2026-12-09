-- ==============================================================================
-- TRAXI Pre-Route + FleetPredict
-- Migracion 0003: Funciones geoespaciales PostGIS, vigencia RN-04 y vista resumen
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Top-N aliados de soporte mas cercanos usando indice GIST KNN (<->)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_aliados_mas_cercanos(
    p_id_ruta UUID,
    p_limite INTEGER DEFAULT 3,
    p_solo_mecanicos BOOLEAN DEFAULT false
)
RETURNS TABLE (
    id_aliado UUID,
    nombre TEXT,
    tipo tipo_aliado_enum,
    radio_cobertura_km NUMERIC(6, 2),
    distancia_geodesica_km NUMERIC(10, 2),
    distancia_vial_estimada_km NUMERIC(10, 2),
    dentro_de_cobertura BOOLEAN,
    latitud DOUBLE PRECISION,
    longitud DOUBLE PRECISION,
    contacto TEXT
)
LANGUAGE sql
STABLE
AS $$
    SELECT
        a.id_aliado,
        a.nombre,
        a.tipo,
        a.radio_cobertura_km,
        ROUND((ST_Distance(r.geometria_punto, a.ubicacion_punto) / 1000.0)::numeric, 2) AS distancia_geodesica_km,
        ROUND(((ST_Distance(r.geometria_punto, a.ubicacion_punto) / 1000.0) * 1.22)::numeric, 2) AS distancia_vial_estimada_km,
        ST_DWithin(r.geometria_punto, a.ubicacion_punto, (a.radio_cobertura_km * 1000.0)::double precision) AS dentro_de_cobertura,
        ST_Y(a.ubicacion_punto::geometry) AS latitud,
        ST_X(a.ubicacion_punto::geometry) AS longitud,
        a.contacto
    FROM ruta_candidata r
    JOIN aliado_soporte a ON a.activo = true
    WHERE r.id_ruta = p_id_ruta
      AND (
          NOT p_solo_mecanicos
          OR a.tipo IN ('Base TRAXION', 'Taller Mecanico')
      )
    ORDER BY r.geometria_punto <-> a.ubicacion_punto
    LIMIT GREATEST(p_limite, 1);
$$;

-- ------------------------------------------------------------------------------
-- 2. RN-01 Bloqueante #3: Existe Base TRAXION o Taller Mecanico en cobertura
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_soporte_mecanico_en_cobertura(p_id_ruta UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM ruta_candidata r
        JOIN aliado_soporte a ON a.activo = true
        WHERE r.id_ruta = p_id_ruta
          AND a.tipo IN ('Base TRAXION', 'Taller Mecanico')
          AND ST_DWithin(
              r.geometria_punto,
              a.ubicacion_punto,
              (a.radio_cobertura_km * 1000.0)::double precision
          )
    );
$$;

-- ------------------------------------------------------------------------------
-- 3. RN-02: Distancia exacta (km) al soporte mecanico mas cercano
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_distancia_soporte_mecanico_km(p_id_ruta UUID)
RETURNS NUMERIC(10, 2)
LANGUAGE sql
STABLE
AS $$
    SELECT ROUND((ST_Distance(r.geometria_punto, a.ubicacion_punto) / 1000.0)::numeric, 2)
    FROM ruta_candidata r
    JOIN aliado_soporte a ON a.activo = true
    WHERE r.id_ruta = p_id_ruta
      AND a.tipo IN ('Base TRAXION', 'Taller Mecanico')
    ORDER BY r.geometria_punto <-> a.ubicacion_punto
    LIMIT 1;
$$;

-- ------------------------------------------------------------------------------
-- 4. RN-04: Vigencia de 90 dias naturales sin despliegue fisico
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_aplicar_vigencia_90_dias(p_usuario_sistema UUID DEFAULT NULL)
RETURNS TABLE (
    id_ruta UUID,
    nombre TEXT,
    dias_transcurridos INTEGER,
    estado_anterior estatus_flujo_enum
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_actor UUID;
    v_rec RECORD;
BEGIN
    v_actor := COALESCE(
        p_usuario_sistema,
        (
            SELECT id_usuario
            FROM perfil_usuario
            WHERE rol = 'direccion_comite' AND activo = true
            ORDER BY created_at ASC
            LIMIT 1
        )
    );

    FOR v_rec IN
        SELECT
            r.id_ruta,
            r.nombre,
            r.estatus_flujo AS prev_status,
            r.puntaje_global,
            r.id_unidad_preasignada,
            FLOOR(EXTRACT(EPOCH FROM (NOW() - COALESCE(r.fecha_dictamen, r.created_at))) / 86400.0)::integer AS elapsed_days
        FROM ruta_candidata r
        WHERE r.estatus_flujo IN ('Aprobada', 'En Evaluacion')
          AND r.fecha_inicio_despliegue IS NULL
          AND COALESCE(r.fecha_dictamen, r.created_at) < NOW() - INTERVAL '90 days'
    LOOP
        UPDATE ruta_candidata
        SET estatus_flujo = 'Requiere Revalidacion'
        WHERE ruta_candidata.id_ruta = v_rec.id_ruta;

        IF v_actor IS NOT NULL THEN
            INSERT INTO bitacora_decision (
                id_ruta,
                id_unidad_asignada,
                estado_anterior,
                estado_nuevo,
                motivo_categoria,
                justificacion_detalle,
                snapshot_puntajes,
                usuario_responsable,
                handoff_traxi_enviado
            )
            VALUES (
                v_rec.id_ruta,
                v_rec.id_unidad_preasignada,
                v_rec.prev_status,
                'Requiere Revalidacion',
                'RN-04 Vigencia Expirada (>90 dias)',
                format(
                    'Degradacion automatica por superar %s dias naturales sin inicio de despliegue fisico.',
                    v_rec.elapsed_days
                ),
                jsonb_build_object(
                    'puntaje_global', v_rec.puntaje_global,
                    'dias_sin_despliegue', v_rec.elapsed_days,
                    'regla', 'RN-04'
                ),
                v_actor,
                false
            );
        END IF;

        id_ruta := v_rec.id_ruta;
        nombre := v_rec.nombre;
        dias_transcurridos := v_rec.elapsed_days;
        estado_anterior := v_rec.prev_status;
        RETURN NEXT;
    END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. Vista ejecutiva consolidada de viabilidad de rutas
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_resumen_rutas_viabilidad
WITH (security_invoker = true) AS
SELECT
    r.id_ruta,
    r.nombre,
    r.tipo_operacion,
    r.estado,
    r.municipio,
    r.localidad,
    ST_Y(r.geometria_punto::geometry) AS latitud,
    ST_X(r.geometria_punto::geometry) AS longitud,
    r.poblacion_objetivo,
    r.rezago_educativo_pct,
    r.duracion_meses,
    r.estatus_flujo,
    r.puntaje_global,
    r.fecha_dictamen,
    r.fecha_inicio_despliegue,
    r.id_unidad_preasignada,
    et.score_seguridad,
    et.score_soporte_tecnico,
    et.score_institucional,
    et.score_factores_externos,
    et.tiene_veto_activo,
    et.detalle_veto,
    et.semaforo,
    cs.nivel_alerta_estatal,
    cs.tiene_patio_nocturno,
    ci.entidad_educativa,
    ci.estatus_convenio_educativo,
    ci.permiso_municipal_estatus,
    fn_soporte_mecanico_en_cobertura(r.id_ruta) AS soporte_mecanico_en_cobertura,
    fn_distancia_soporte_mecanico_km(r.id_ruta) AS distancia_soporte_mecanico_km,
    uf.numero_economico AS unidad_numero_economico,
    pf.nivel_riesgo AS unidad_nivel_riesgo,
    pf.probabilidad_falla AS unidad_probabilidad_falla
FROM ruta_candidata r
LEFT JOIN LATERAL (
    SELECT e.*
    FROM evaluacion_triangulo e
    WHERE e.id_ruta = r.id_ruta
    ORDER BY e.fecha_evaluacion DESC
    LIMIT 1
) et ON true
LEFT JOIN checklist_seguridad_resguardo cs ON cs.id_ruta = r.id_ruta
LEFT JOIN convenio_institucional ci ON ci.id_ruta = r.id_ruta
LEFT JOIN unidad_flota uf ON uf.id_unidad = r.id_unidad_preasignada
LEFT JOIN LATERAL (
    SELECT p.*
    FROM prediccion_fleetpredict p
    WHERE p.id_unidad = r.id_unidad_preasignada
    ORDER BY p.fecha_prediccion DESC
    LIMIT 1
) pf ON true;
