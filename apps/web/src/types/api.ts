export type TipoOperacion = "educativa" | "corporativa";

export type EstatusFlujo =
  | "En Evaluacion"
  | "En Revision"
  | "Aprobada"
  | "Condicionada"
  | "Rechazada"
  | "Requiere Revalidacion";

export type Semaforo = "Verde" | "Amarillo" | "Rojo";
export type NivelAlerta = "Bajo" | "Medio" | "Alto";
export type EntidadEducativa = "INEA" | "INAEBA" | "Otro";
export type EstatusConvenio = "Pendiente" | "En Tramite" | "Firmado";
export type EstatusPermiso = "Pendiente" | "En Tramite" | "Aprobado";
export type TipoAliado =
  | "Base TRAXION"
  | "Taller Mecanico"
  | "Conectividad"
  | "Energia";
export type NivelRiesgo = "Bajo" | "Medio" | "Alto" | "Critico";

export type RolSistema =
  | "planeador_rutas"
  | "responsable_seguridad"
  | "gestor_flota"
  | "enlace_institucional"
  | "direccion_comite";

export interface UserContext {
  id_usuario: string;
  email: string;
  nombre_completo: string;
  rol: RolSistema;
}

export interface VetoDetalle {
  regla: string;
  bloqueante: string;
  mensaje: string;
}

export interface ChecklistSeguridadPayload {
  nivel_alerta_estatal: NivelAlerta;
  tiene_patio_nocturno: boolean;
  tiene_muros_perimetrales: boolean;
  tiene_iluminacion: boolean;
  tiene_camaras_perimetrales: boolean;
  vigilancia_confirmada: boolean;
  apropiacion_comunitaria_score: number;
  evidencia_urls: string[];
}

export interface ConvenioInstitucionalPayload {
  entidad_educativa: EntidadEducativa;
  estatus_convenio_educativo: EstatusConvenio;
  permiso_municipal_estatus: EstatusPermiso;
  aliados_locales_vinculados: Array<{ nombre: string; contacto: string }>;
  fecha_vigencia: string | null;
  documento_url: string | null;
}

export interface TriangleEvaluationResponse {
  id_evaluacion: string;
  id_ruta: string;
  score_seguridad: number;
  score_soporte_tecnico: number;
  score_institucional: number;
  score_factores_externos: number;
  puntaje_global: number;
  pesos_config: {
    seguridad: number;
    soporte_tecnico: number;
    institucional: number;
    factores_externos: number;
  };
  tiene_veto_activo: boolean;
  detalle_veto: VetoDetalle[];
  semaforo: Semaforo;
  estatus_flujo_actual: EstatusFlujo | null;
  alertas_tecnicas: string[];
  evaluado_por: string;
  fecha_evaluacion: string;
}

export interface RouteSummary {
  id_ruta: string;
  nombre: string;
  tipo_operacion: TipoOperacion;
  estado: string;
  municipio: string;
  localidad: string;
  latitud: number;
  longitud: number;
  poblacion_objetivo: number;
  rezago_educativo_pct: number;
  duracion_meses: number;
  estatus_flujo: EstatusFlujo;
  puntaje_global: number | null;
  semaforo: Semaforo | null;
  tiene_veto_activo: boolean;
  distancia_soporte_mecanico_km: number | null;
  soporte_mecanico_en_cobertura: boolean;
  id_unidad_preasignada: string | null;
  unidad_numero_economico: string | null;
  unidad_nivel_riesgo: NivelRiesgo | null;
  fecha_dictamen: string | null;
  fecha_inicio_despliegue: string | null;
  created_at: string;
}

export interface AliadoResponse {
  id_aliado: string;
  nombre: string;
  tipo: TipoAliado;
  latitud: number;
  longitud: number;
  radio_cobertura_km: number;
  capacidades: Record<string, unknown>;
  contacto: string;
  activo: boolean;
}

export interface AliadoCercanoItem {
  id_aliado: string;
  nombre: string;
  tipo: TipoAliado;
  radio_cobertura_km: number;
  distancia_geodesica_km: number;
  distancia_vial_estimada_km: number;
  fuente_distancia: string;
  dentro_de_cobertura: boolean;
  latitud: number;
  longitud: number;
  contacto: string;
}

export interface RouteDetailResponse {
  ruta: RouteSummary;
  checklist_seguridad: ChecklistSeguridadPayload | null;
  convenio_institucional: ConvenioInstitucionalPayload | null;
  evaluacion_triangulo: TriangleEvaluationResponse | null;
  aliados_cercanos: AliadoCercanoItem[];
  geocerca_geojson: Record<string, unknown>;
}

export interface RouteRankingItem {
  posicion: number;
  id_ruta: string;
  nombre: string;
  estado: string;
  estatus_flujo: EstatusFlujo;
  poblacion_objetivo: number;
  rezago_educativo_pct: number;
  puntaje_viabilidad: number;
  indice_prioridad_social: number;
  score_combinado: number;
  semaforo: Semaforo | null;
  distancia_soporte_mecanico_km: number | null;
}

export interface RouteCreatePayload {
  nombre: string;
  tipo_operacion: TipoOperacion;
  estado: string;
  municipio: string;
  localidad: string;
  latitud: number;
  longitud: number;
  poblacion_objetivo: number;
  rezago_educativo_pct: number;
  duracion_meses: number;
}

export interface AliadoCreatePayload {
  nombre: string;
  tipo: TipoAliado;
  latitud: number;
  longitud: number;
  radio_cobertura_km: number;
  capacidades: Record<string, unknown>;
  contacto: string;
}

export interface RoadGeometryItem {
  id_aliado: string;
  nombre: string;
  tipo: TipoAliado;
  dentro_de_cobertura: boolean;
  distancia_geodesica_km: number;
  distancia_vial_estimada_km: number;
  fuente: string;
  coordinates: [number, number][];
}

export interface RoiEstimado {
  rescates_evitados_anual: number;
  ahorro_preventivo_mxn: number;
  beneficiarios_protegidos: number;
  tasa_cumplimiento_pct: number;
}

export interface DashboardKpisResponse {
  total_rutas: number;
  rutas_por_estatus: Record<string, number>;
  poblacion_objetivo_total: number;
  poblacion_rutas_aprobadas: number;
  barreras_recurrentes_triangulo: Record<string, number>;
  salud_flota_distribucion: Record<string, number>;
  rutas_listas_handoff: number;
  rutas_destacadas: RouteSummary[];
  roi_estimado?: RoiEstimado;
}

export interface TriangleEvaluatePayload {
  pesos: {
    seguridad: number;
    soporte_tecnico: number;
    institucional: number;
    factores_externos: number;
  };
  score_soporte_tecnico_manual?: number | null;
  score_factores_externos: number;
  conectividad_satelital_disponible: boolean;
  energia_respaldo_disponible: boolean;
}

export type TipoUnidad = "Aula Movil" | "Autobus de Transporte";
export type EstatusDisponibilidad =
  | "Disponible"
  | "Asignada"
  | "Mantenimiento"
  | "Bloqueada";

export interface DtcCodeItem {
  codigo: string;
  severidad: "baja" | "media" | "alta" | "critica";
  subsistema:
    | "frenos"
    | "inyeccion"
    | "generador_electrico"
    | "enfriamiento"
    | "general";
  descripcion?: string | null;
}

export interface DtcCatalogEntry {
  code: string;
  description: string;
  subsystem:
    | "frenos"
    | "inyeccion"
    | "generador_electrico"
    | "enfriamiento"
    | "general";
  severity: "baja" | "media" | "alta" | "critica";
  weight: number;
  preventive_action: string;
}

export interface DtcCatalogResponse {
  standard: string;
  version: string;
  codes: DtcCatalogEntry[];
}

export interface TelemetryIngestPayload {
  temperatura_motor_c: number;
  consumo_combustible_km_l: number;
  codigos_dtc_obd: DtcCodeItem[];
  dias_desde_ultimo_mantenimiento: number;
  fallas_previas_12m: number;
  kilometraje_actual?: number | null;
  horas_operacion_total?: number | null;
}

export interface TelemetryRecord {
  id_lectura: string;
  id_unidad: string;
  fecha_lectura: string;
  temperatura_motor_c: number;
  consumo_combustible_km_l: number;
  codigos_dtc_obd: DtcCodeItem[];
  dias_desde_ultimo_mantenimiento: number;
  fallas_previas_12m: number;
}

export interface ShapFactor {
  feature: string;
  etiqueta?: string | null;
  valor_actual?: number | string | null;
  impacto_shap: number;
}

export interface WorkOrderItem {
  prioridad: "critica" | "alta" | "media" | "baja";
  subsistema: string;
  orden: string;
}

export interface FleetPredictResponse {
  id_prediccion: string;
  id_unidad: string;
  probabilidad_falla: number;
  nivel_riesgo: NivelRiesgo;
  componentes_criticos: Record<string, number>;
  factores_explicativos_shap: ShapFactor[];
  recomendaciones_mantenimiento: WorkOrderItem[];
  fecha_prediccion: string;
  latencia_ms?: number | null;
  alertas_tecnicas: string[];
}

export interface FleetUnitDetail {
  id_unidad: string;
  numero_economico: string;
  tipo_unidad: TipoUnidad;
  anio_modelo: number;
  kilometraje_actual: number;
  horas_operacion_total: number;
  estatus_disponibilidad: EstatusDisponibilidad;
  ultima_telemetria: TelemetryRecord | null;
  ultima_prediccion: FleetPredictResponse | null;
}

export interface CompatibilityResult {
  id_ruta: string;
  id_unidad: string;
  numero_economico: string;
  nivel_riesgo_unidad: NivelRiesgo;
  distancia_geodesica_km: number;
  distancia_vial_km: number;
  distancia_evaluada_km: number;
  limite_rn02_km: number;
  compatible: boolean;
  regla_violada: string | null;
  mensaje: string;
  advertencia_operativa?: string | null;
}

export interface RecommendedUnitItem {
  id_unidad: string;
  numero_economico: string;
  tipo_unidad: TipoUnidad;
  anio_modelo: number;
  estatus_disponibilidad: EstatusDisponibilidad;
  nivel_riesgo: NivelRiesgo;
  probabilidad_falla: number;
  compatible: boolean;
  score_recomendacion: number;
  motivo_recomendacion: string;
  advertencia_operativa?: string | null;
  distancia_soporte_km: number;
}

// --- Modulo 4 & 5: Gobernanza, Comparador y Handoff TRAXI ---
export interface DictamenPayload {
  nuevo_estatus: EstatusFlujo;
  motivo_categoria: string;
  justificacion_detalle: string;
}

export interface AuditLogEntry {
  id_bitacora: string;
  id_ruta: string;
  id_unidad_asignada: string | null;
  estado_anterior: EstatusFlujo | null;
  estado_nuevo: EstatusFlujo;
  motivo_categoria: string;
  justificacion_detalle: string;
  snapshot_puntajes: Record<string, unknown>;
  usuario_responsable: string;
  usuario_nombre: string | null;
  timestamp: string;
  handoff_traxi_enviado: boolean;
  folio_handoff_traxi: string | null;
}

export interface ExpiredRouteItem {
  id_ruta: string;
  nombre: string;
  dias_transcurridos: number;
  estado_anterior: EstatusFlujo;
}

export interface ExpiryCheckResponse {
  total_degradadas: number;
  rutas_degradadas: ExpiredRouteItem[];
}

export interface CompareItem {
  id_ruta: string;
  nombre: string;
  estado: string;
  tipo_operacion: string;
  estatus_flujo: EstatusFlujo;
  puntaje_global: number | null;
  score_seguridad: number | null;
  score_soporte_tecnico: number | null;
  score_institucional: number | null;
  semaforo: Semaforo | null;
  tiene_veto_activo: boolean;
  distancia_soporte_mecanico_km: number | null;
  poblacion_objetivo: number;
  rezago_educativo_pct: number;
  unidad_numero_economico: string | null;
  unidad_nivel_riesgo: NivelRiesgo | null;
  unidad_probabilidad_falla: number | null;
}

export interface CompareRoutesResponse {
  total: number;
  rutas: CompareItem[];
}

export interface HandoffPayload {
  schema_version: string;
  folio_pre_route: string;
  fecha_emision: string;
  ruta: Record<string, unknown>;
  geocerca_geojson: Record<string, unknown>;
  triangulo_no_negociable: Record<string, unknown>;
  patio_pernocta_seguro: Record<string, unknown>;
  unidad_asignada: Record<string, unknown>;
  fleetpredict_certificacion: Record<string, unknown>;
  contactos_gubernamentales: Record<string, unknown>;
  auditoria_dictamen: Record<string, unknown>;
}

export interface HandoffStatusResponse {
  id_ruta: string;
  eligible: boolean;
  estatus_flujo: EstatusFlujo;
  dias_vigencia_restantes: number | null;
  bloqueantes: string[];
  preview_payload: HandoffPayload | null;
}

export interface TraxiMockReceipt {
  recibido: boolean;
  folio_confirmacion: string;
  destinos: string[];
  timestamp_recepcion: string;
  id_ruta: string;
  folio_pre_route: string;
  mensaje: string;
}

export interface HandoffResponse {
  enviado: boolean;
  receipt: TraxiMockReceipt;
  payload: HandoffPayload;
  audit_entry: AuditLogEntry;
}

// --- Copiloto IA (Gemini + Motor Deterministico) ---
export interface CopilotAction {
  label: string;
  href: string;
  role_hint?: string | null;
}

export interface CopilotAskRequest {
  question: string;
  context_route_id?: string | null;
  context_unit_id?: string | null;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface CopilotAskResponse {
  answer: string;
  mode: "gemini" | "deterministic";
  model: string;
  highlights: string[];
  actions: CopilotAction[];
  gemini_configured: boolean;
  latency_ms: number;
}

export interface CopilotStatusResponse {
  gemini_configured: boolean;
  model: string;
  active_mode: "gemini" | "deterministic";
}
