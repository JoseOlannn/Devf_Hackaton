-- ==============================================================================
-- TRAXI Pre-Route + FleetPredict
-- Migracion 0002: Tablas Core (9 entidades del modelo + perfil_usuario RBAC),
-- indices espaciales GIST, constraints de dominio e inmutabilidad RN-03.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Auxiliar RBAC: Perfiles de usuario (5 roles del SRS)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS perfil_usuario (
    id_usuario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    nombre_completo TEXT NOT NULL,
    rol rol_sistema_enum NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 1. ruta_candidata
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ruta_candidata (
    id_ruta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    tipo_operacion tipo_operacion_enum NOT NULL,
    estado TEXT NOT NULL,
    municipio TEXT NOT NULL,
    localidad TEXT NOT NULL,
    geometria_punto GEOGRAPHY(POINT, 4326) NOT NULL,
    poblacion_objetivo INTEGER NOT NULL CHECK (poblacion_objetivo > 0),
    rezago_educativo_pct NUMERIC(5, 2) NOT NULL CHECK (rezago_educativo_pct BETWEEN 0 AND 100),
    duracion_meses INTEGER NOT NULL CHECK (duracion_meses > 0),
    estatus_flujo estatus_flujo_enum NOT NULL DEFAULT 'En Evaluacion',
    puntaje_global NUMERIC(5, 2) CHECK (puntaje_global IS NULL OR (puntaje_global BETWEEN 0 AND 100)),
    fecha_dictamen TIMESTAMPTZ,
    fecha_inicio_despliegue TIMESTAMPTZ,
    creado_por UUID NOT NULL REFERENCES perfil_usuario(id_usuario) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. evaluacion_triangulo
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evaluacion_triangulo (
    id_evaluacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ruta UUID NOT NULL REFERENCES ruta_candidata(id_ruta) ON DELETE CASCADE,
    score_seguridad NUMERIC(5, 2) NOT NULL CHECK (score_seguridad BETWEEN 0 AND 100),
    score_soporte_tecnico NUMERIC(5, 2) NOT NULL CHECK (score_soporte_tecnico BETWEEN 0 AND 100),
    score_institucional NUMERIC(5, 2) NOT NULL CHECK (score_institucional BETWEEN 0 AND 100),
    score_factores_externos NUMERIC(5, 2) NOT NULL DEFAULT 75.00 CHECK (score_factores_externos BETWEEN 0 AND 100),
    pesos_config JSONB NOT NULL DEFAULT '{"seguridad": 0.35, "soporte_tecnico": 0.30, "institucional": 0.25, "factores_externos": 0.10}'::jsonb,
    tiene_veto_activo BOOLEAN NOT NULL DEFAULT false,
    detalle_veto JSONB NOT NULL DEFAULT '[]'::jsonb,
    semaforo semaforo_enum NOT NULL,
    evaluado_por UUID NOT NULL REFERENCES perfil_usuario(id_usuario) ON DELETE RESTRICT,
    fecha_evaluacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. checklist_seguridad_resguardo
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS checklist_seguridad_resguardo (
    id_checklist UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ruta UUID NOT NULL UNIQUE REFERENCES ruta_candidata(id_ruta) ON DELETE CASCADE,
    nivel_alerta_estatal nivel_alerta_enum NOT NULL DEFAULT 'Bajo',
    tiene_patio_nocturno BOOLEAN NOT NULL DEFAULT false,
    tiene_muros_perimetrales BOOLEAN NOT NULL DEFAULT false,
    tiene_iluminacion BOOLEAN NOT NULL DEFAULT false,
    tiene_camaras_perimetrales BOOLEAN NOT NULL DEFAULT false,
    vigilancia_confirmada BOOLEAN NOT NULL DEFAULT false,
    apropiacion_comunitaria_score NUMERIC(5, 2) NOT NULL DEFAULT 50.00 CHECK (apropiacion_comunitaria_score BETWEEN 0 AND 100),
    evidencia_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    actualizado_por UUID REFERENCES perfil_usuario(id_usuario) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. convenio_institucional
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS convenio_institucional (
    id_convenio UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ruta UUID NOT NULL UNIQUE REFERENCES ruta_candidata(id_ruta) ON DELETE CASCADE,
    entidad_educativa entidad_educativa_enum NOT NULL DEFAULT 'INEA',
    estatus_convenio_educativo estatus_convenio_enum NOT NULL DEFAULT 'Pendiente',
    permiso_municipal_estatus estatus_permiso_enum NOT NULL DEFAULT 'Pendiente',
    aliados_locales_vinculados JSONB NOT NULL DEFAULT '[]'::jsonb,
    fecha_vigencia DATE,
    documento_url TEXT,
    actualizado_por UUID REFERENCES perfil_usuario(id_usuario) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. aliado_soporte
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS aliado_soporte (
    id_aliado UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    tipo tipo_aliado_enum NOT NULL,
    ubicacion_punto GEOGRAPHY(POINT, 4326) NOT NULL,
    radio_cobertura_km NUMERIC(6, 2) NOT NULL CHECK (radio_cobertura_km > 0),
    capacidades JSONB NOT NULL DEFAULT '{}'::jsonb,
    contacto TEXT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. unidad_flota
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS unidad_flota (
    id_unidad UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    numero_economico TEXT NOT NULL UNIQUE,
    tipo_unidad tipo_unidad_enum NOT NULL,
    anio_modelo INTEGER NOT NULL CHECK (anio_modelo BETWEEN 2000 AND 2035),
    kilometraje_actual INTEGER NOT NULL CHECK (kilometraje_actual >= 0),
    horas_operacion_total INTEGER NOT NULL CHECK (horas_operacion_total >= 0),
    estatus_disponibilidad estatus_disponibilidad_enum NOT NULL DEFAULT 'Disponible',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vinculo opcional de unidad preasignada en ruta_candidata (RN-02, RN-05, RN-06)
ALTER TABLE ruta_candidata
    ADD COLUMN IF NOT EXISTS id_unidad_preasignada UUID REFERENCES unidad_flota(id_unidad) ON DELETE SET NULL;

-- ------------------------------------------------------------------------------
-- 7. telemetria_obd
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS telemetria_obd (
    id_lectura UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_unidad UUID NOT NULL REFERENCES unidad_flota(id_unidad) ON DELETE CASCADE,
    fecha_lectura TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    temperatura_motor_c NUMERIC(5, 2) NOT NULL CHECK (temperatura_motor_c BETWEEN -20 AND 160),
    consumo_combustible_km_l NUMERIC(5, 2) NOT NULL CHECK (consumo_combustible_km_l > 0),
    codigos_dtc_obd JSONB NOT NULL DEFAULT '[]'::jsonb,
    dias_desde_ultimo_mantenimiento INTEGER NOT NULL CHECK (dias_desde_ultimo_mantenimiento >= 0),
    fallas_previas_12m INTEGER NOT NULL CHECK (fallas_previas_12m >= 0)
);

-- ------------------------------------------------------------------------------
-- 8. prediccion_fleetpredict
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prediccion_fleetpredict (
    id_prediccion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_unidad UUID NOT NULL REFERENCES unidad_flota(id_unidad) ON DELETE CASCADE,
    probabilidad_falla NUMERIC(5, 4) NOT NULL CHECK (probabilidad_falla BETWEEN 0 AND 1),
    nivel_riesgo nivel_riesgo_enum NOT NULL,
    componentes_criticos JSONB NOT NULL DEFAULT '{}'::jsonb,
    factores_explicativos_shap JSONB NOT NULL DEFAULT '[]'::jsonb,
    recomendaciones_mantenimiento JSONB NOT NULL DEFAULT '[]'::jsonb,
    fecha_prediccion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. bitacora_decision (INMUTABLE — RN-03)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bitacora_decision (
    id_bitacora UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ruta UUID NOT NULL REFERENCES ruta_candidata(id_ruta) ON DELETE RESTRICT,
    id_unidad_asignada UUID REFERENCES unidad_flota(id_unidad) ON DELETE RESTRICT,
    estado_anterior estatus_flujo_enum,
    estado_nuevo estatus_flujo_enum NOT NULL,
    motivo_categoria TEXT NOT NULL,
    justificacion_detalle TEXT NOT NULL CHECK (length(trim(justificacion_detalle)) > 0),
    snapshot_puntajes JSONB NOT NULL,
    usuario_responsable UUID NOT NULL REFERENCES perfil_usuario(id_usuario) ON DELETE RESTRICT,
    "timestamp" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    handoff_traxi_enviado BOOLEAN NOT NULL DEFAULT false,
    folio_handoff_traxi TEXT
);

-- ------------------------------------------------------------------------------
-- Indices Espaciales GIST e Indices Operativos B-Tree
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ruta_candidata_geometria_gist
    ON ruta_candidata USING GIST (geometria_punto);

CREATE INDEX IF NOT EXISTS idx_aliado_soporte_ubicacion_gist
    ON aliado_soporte USING GIST (ubicacion_punto);

CREATE INDEX IF NOT EXISTS idx_ruta_candidata_estatus
    ON ruta_candidata (estatus_flujo);

CREATE INDEX IF NOT EXISTS idx_evaluacion_triangulo_ruta_fecha
    ON evaluacion_triangulo (id_ruta, fecha_evaluacion DESC);

CREATE INDEX IF NOT EXISTS idx_telemetria_obd_unidad_fecha
    ON telemetria_obd (id_unidad, fecha_lectura DESC);

CREATE INDEX IF NOT EXISTS idx_prediccion_fleetpredict_unidad_fecha
    ON prediccion_fleetpredict (id_unidad, fecha_prediccion DESC);

CREATE INDEX IF NOT EXISTS idx_bitacora_decision_ruta_ts
    ON bitacora_decision (id_ruta, "timestamp" DESC);

-- ------------------------------------------------------------------------------
-- Triggers de Integridad e Inmutabilidad
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ruta_candidata_updated_at ON ruta_candidata;
CREATE TRIGGER trg_ruta_candidata_updated_at
    BEFORE UPDATE ON ruta_candidata
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_checklist_seguridad_updated_at ON checklist_seguridad_resguardo;
CREATE TRIGGER trg_checklist_seguridad_updated_at
    BEFORE UPDATE ON checklist_seguridad_resguardo
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_convenio_institucional_updated_at ON convenio_institucional;
CREATE TRIGGER trg_convenio_institucional_updated_at
    BEFORE UPDATE ON convenio_institucional
    FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- RN-03: Inmutabilidad estricta en bitacora_decision (solo INSERT permitido)
CREATE OR REPLACE FUNCTION fn_bloquear_modificacion_bitacora()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'RN-03: La tabla bitacora_decision es inmutable; operacion % no permitida.', TG_OP
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_bitacora_inmutable ON bitacora_decision;
CREATE TRIGGER trg_bitacora_inmutable
    BEFORE UPDATE OR DELETE ON bitacora_decision
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_modificacion_bitacora();
