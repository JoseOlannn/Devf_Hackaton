-- ==============================================================================
-- TRAXI Pre-Route + FleetPredict
-- Migracion 0004: Politicas RBAC / Row-Level Security (RLS) para los 5 roles
-- y provisionamiento idempotente de Supabase Storage ('evidencias-traxi').
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Asegurar roles base en entornos PostgreSQL/PostGIS locales sin Supabase Auth
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN BYPASSRLS;
    END IF;
END
$$;

-- ------------------------------------------------------------------------------
-- 2. Helper de lectura de rol RBAC desde JWT Supabase o sesion local
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS rol_sistema_enum
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_claims_raw TEXT;
    v_claims JSONB;
    v_role_text TEXT;
    v_user_id TEXT;
    v_role rol_sistema_enum;
BEGIN
    v_claims_raw := current_setting('request.jwt.claims', true);
    IF v_claims_raw IS NOT NULL AND length(trim(v_claims_raw)) > 0 THEN
        v_claims := v_claims_raw::jsonb;
        v_role_text := COALESCE(v_claims ->> 'rol', v_claims -> 'app_metadata' ->> 'rol');
        IF v_role_text IS NOT NULL THEN
            RETURN v_role_text::rol_sistema_enum;
        END IF;

        v_user_id := v_claims ->> 'sub';
        IF v_user_id IS NOT NULL THEN
            SELECT rol INTO v_role
            FROM public.perfil_usuario
            WHERE id_usuario = v_user_id::uuid AND activo = true;
            RETURN v_role;
        END IF;
    END IF;

    v_role_text := NULLIF(current_setting('app.current_role', true), '');
    IF v_role_text IS NOT NULL THEN
        RETURN v_role_text::rol_sistema_enum;
    END IF;

    RETURN NULL;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. Activar RLS en las tablas del dominio (sin FORCE para que service_role/admin opere)
-- ------------------------------------------------------------------------------
ALTER TABLE perfil_usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE ruta_candidata ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluacion_triangulo ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_seguridad_resguardo ENABLE ROW LEVEL SECURITY;
ALTER TABLE convenio_institucional ENABLE ROW LEVEL SECURITY;
ALTER TABLE aliado_soporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE unidad_flota ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetria_obd ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediccion_fleetpredict ENABLE ROW LEVEL SECURITY;
ALTER TABLE bitacora_decision ENABLE ROW LEVEL SECURITY;

-- Lectura autenticada transversal (necesaria para auditoria, comparador y mapa)
CREATE POLICY "rls_lectura_perfil_usuario" ON perfil_usuario
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_ruta_candidata" ON ruta_candidata
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_evaluacion_triangulo" ON evaluacion_triangulo
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_checklist_seguridad" ON checklist_seguridad_resguardo
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_convenio_institucional" ON convenio_institucional
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_aliado_soporte" ON aliado_soporte
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_unidad_flota" ON unidad_flota
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_telemetria_obd" ON telemetria_obd
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_prediccion_fleetpredict" ON prediccion_fleetpredict
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "rls_lectura_bitacora_decision" ON bitacora_decision
    FOR SELECT TO authenticated USING (true);

-- Permisos de escritura por rol RBAC (5 perfiles SRS)
-- 1) Planeador de Rutas + Direccion/Comite
CREATE POLICY "rls_insert_ruta_planeador" ON ruta_candidata
    FOR INSERT TO authenticated
    WITH CHECK (public.current_app_role() IN ('planeador_rutas', 'direccion_comite'));

CREATE POLICY "rls_update_ruta_roles" ON ruta_candidata
    FOR UPDATE TO authenticated
    USING (
        public.current_app_role() IN (
            'planeador_rutas',
            'gestor_flota',
            'direccion_comite'
        )
    )
    WITH CHECK (
        public.current_app_role() IN (
            'planeador_rutas',
            'gestor_flota',
            'direccion_comite'
        )
    );

-- 2) Evaluacion Triangulo (evaluadores tecnicos + comite)
CREATE POLICY "rls_insert_evaluacion_triangulo" ON evaluacion_triangulo
    FOR INSERT TO authenticated
    WITH CHECK (
        public.current_app_role() IN (
            'planeador_rutas',
            'responsable_seguridad',
            'enlace_institucional',
            'direccion_comite'
        )
    );

-- 3) Responsable de Seguridad (checklist y vetos territoriales)
CREATE POLICY "rls_write_checklist_seguridad" ON checklist_seguridad_resguardo
    FOR ALL TO authenticated
    USING (public.current_app_role() IN ('responsable_seguridad', 'direccion_comite'))
    WITH CHECK (public.current_app_role() IN ('responsable_seguridad', 'direccion_comite'));

-- 4) Enlace Institucional (convenios INEA/INAEBA y permisos municipales)
CREATE POLICY "rls_write_convenio_institucional" ON convenio_institucional
    FOR ALL TO authenticated
    USING (public.current_app_role() IN ('enlace_institucional', 'direccion_comite'))
    WITH CHECK (public.current_app_role() IN ('enlace_institucional', 'direccion_comite'));

-- 5) Gestor de Flota (catalogo de aliados mecanicos, unidades, telemetria y FleetPredict)
CREATE POLICY "rls_write_aliado_soporte" ON aliado_soporte
    FOR ALL TO authenticated
    USING (public.current_app_role() IN ('planeador_rutas', 'gestor_flota', 'direccion_comite'))
    WITH CHECK (public.current_app_role() IN ('planeador_rutas', 'gestor_flota', 'direccion_comite'));

CREATE POLICY "rls_write_unidad_flota" ON unidad_flota
    FOR ALL TO authenticated
    USING (public.current_app_role() IN ('gestor_flota', 'direccion_comite'))
    WITH CHECK (public.current_app_role() IN ('gestor_flota', 'direccion_comite'));

CREATE POLICY "rls_write_telemetria_obd" ON telemetria_obd
    FOR INSERT TO authenticated
    WITH CHECK (public.current_app_role() IN ('gestor_flota', 'direccion_comite'));

CREATE POLICY "rls_write_prediccion_fleetpredict" ON prediccion_fleetpredict
    FOR INSERT TO authenticated
    WITH CHECK (public.current_app_role() IN ('gestor_flota', 'direccion_comite'));

-- 6) Bitacora de Decisiones: solo INSERT permitido (sin UPDATE ni DELETE — RN-03)
CREATE POLICY "rls_insert_bitacora_decision" ON bitacora_decision
    FOR INSERT TO authenticated
    WITH CHECK (
        public.current_app_role() IN (
            'planeador_rutas',
            'responsable_seguridad',
            'gestor_flota',
            'enlace_institucional',
            'direccion_comite'
        )
    );

-- ------------------------------------------------------------------------------
-- 4. Provisionamiento idempotente de Supabase Storage ('evidencias-traxi')
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'storage' AND table_name = 'buckets'
    ) THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (
            'evidencias-traxi',
            'evidencias-traxi',
            false,
            10485760,
            ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
        )
        ON CONFLICT (id) DO NOTHING;
    END IF;
END
$$;
