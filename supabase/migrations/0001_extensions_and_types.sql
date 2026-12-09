-- ==============================================================================
-- TRAXI Pre-Route + FleetPredict
-- Migracion 0001: Extensiones geoespaciales y tipos ENUM estrictos
-- Compatible con Supabase (PostgreSQL + PostGIS) y Docker postgis/postgis:16-3.4
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_operacion_enum') THEN
        CREATE TYPE tipo_operacion_enum AS ENUM ('educativa', 'corporativa');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estatus_flujo_enum') THEN
        CREATE TYPE estatus_flujo_enum AS ENUM (
            'En Evaluacion',
            'En Revision',
            'Aprobada',
            'Condicionada',
            'Rechazada',
            'Requiere Revalidacion'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'semaforo_enum') THEN
        CREATE TYPE semaforo_enum AS ENUM ('Verde', 'Amarillo', 'Rojo');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'nivel_alerta_enum') THEN
        CREATE TYPE nivel_alerta_enum AS ENUM ('Bajo', 'Medio', 'Alto');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entidad_educativa_enum') THEN
        CREATE TYPE entidad_educativa_enum AS ENUM ('INEA', 'INAEBA', 'Otro');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estatus_convenio_enum') THEN
        CREATE TYPE estatus_convenio_enum AS ENUM ('Pendiente', 'En Tramite', 'Firmado');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estatus_permiso_enum') THEN
        CREATE TYPE estatus_permiso_enum AS ENUM ('Pendiente', 'En Tramite', 'Aprobado');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_aliado_enum') THEN
        CREATE TYPE tipo_aliado_enum AS ENUM (
            'Base TRAXION',
            'Taller Mecanico',
            'Conectividad',
            'Energia'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_unidad_enum') THEN
        CREATE TYPE tipo_unidad_enum AS ENUM ('Aula Movil', 'Autobus de Transporte');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estatus_disponibilidad_enum') THEN
        CREATE TYPE estatus_disponibilidad_enum AS ENUM (
            'Disponible',
            'Asignada',
            'Mantenimiento',
            'Bloqueada'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'nivel_riesgo_enum') THEN
        CREATE TYPE nivel_riesgo_enum AS ENUM ('Bajo', 'Medio', 'Alto', 'Critico');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rol_sistema_enum') THEN
        CREATE TYPE rol_sistema_enum AS ENUM (
            'planeador_rutas',
            'responsable_seguridad',
            'gestor_flota',
            'enlace_institucional',
            'direccion_comite'
        );
    END IF;
END
$$;
