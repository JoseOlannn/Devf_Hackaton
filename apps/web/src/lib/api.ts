import type {
  AliadoCercanoItem,
  AliadoCreatePayload,
  AliadoResponse,
  AuditLogEntry,
  ChecklistSeguridadPayload,
  CompareRoutesResponse,
  CompatibilityResult,
  ConvenioInstitucionalPayload,
  CopilotAskRequest,
  CopilotAskResponse,
  CopilotStatusResponse,
  DashboardKpisResponse,
  DictamenPayload,
  DtcCatalogResponse,
  ExpiryCheckResponse,
  FleetPredictResponse,
  FleetUnitDetail,
  HandoffResponse,
  HandoffStatusResponse,
  RecommendedUnitItem,
  RoadGeometryItem,
  RolSistema,
  RouteCreatePayload,
  RouteDetailResponse,
  RouteRankingItem,
  RouteSummary,
  TelemetryIngestPayload,
  TriangleEvaluatePayload,
  TriangleEvaluationResponse,
  UserContext,
} from "@/types/api";

const API_BASE =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const GET_CACHE_TTL_MS = 15_000;
const GET_CACHE = new Map<string, { expiresAt: number; data: unknown }>();
const IN_FLIGHT = new Map<string, Promise<unknown>>();

export function invalidateApiCache(): void {
  GET_CACHE.clear();
}

async function apiFetch<T>(
  path: string,
  role: RolSistema,
  init: RequestInit = {},
  options?: { forceRefresh?: boolean }
): Promise<T> {
  const method = (init.method || "GET").toUpperCase();
  const cacheKey = `${role}:${path}`;

  if (method !== "GET") {
    GET_CACHE.clear();
  } else if (!options?.forceRefresh) {
    const cached = GET_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    const existing = IN_FLIGHT.get(cacheKey);
    if (existing) {
      return (await existing) as T;
    }
  }

  const headers = new Headers(init.headers);
  headers.set("X-Demo-Role", role);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const runRequest = async (): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers,
        cache: "no-store",
      });
    } catch {
      throw new ApiError(
        `No se pudo conectar con la API FastAPI (${API_BASE}). Verifica que el backend esté activo.`,
        0
      );
    }

    if (!response.ok) {
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = await response.text();
      }
      const detail =
        typeof payload === "object" && payload !== null && "detail" in payload
          ? (payload as { detail: unknown }).detail
          : payload;
      const message =
        typeof detail === "string"
          ? detail
          : typeof detail === "object" && detail !== null && "mensaje" in detail
            ? String((detail as { mensaje: unknown }).mensaje)
            : `Error HTTP ${response.status} en ${path}`;
      throw new ApiError(message, response.status, detail);
    }

    const parsed = (await response.json()) as T;
    if (method === "GET") {
      GET_CACHE.set(cacheKey, {
        expiresAt: Date.now() + GET_CACHE_TTL_MS,
        data: parsed,
      });
    }
    return parsed;
  };

  if (method === "GET") {
    const promise = runRequest().finally(() => {
      IN_FLIGHT.delete(cacheKey);
    });
    IN_FLIGHT.set(cacheKey, promise);
    return promise;
  }

  return runRequest();
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

export function fetchDemoUsers(role: RolSistema): Promise<UserContext[]> {
  return apiFetch<UserContext[]>("/api/v1/auth/demo-users", role);
}

export function fetchDashboardKpis(
  role: RolSistema,
  forceRefresh = false
): Promise<DashboardKpisResponse> {
  return apiFetch<DashboardKpisResponse>(
    "/api/v1/dashboard/kpis",
    role,
    {},
    { forceRefresh }
  );
}

export function fetchRoutes(
  role: RolSistema,
  forceRefresh = false
): Promise<RouteSummary[]> {
  return apiFetch<RouteSummary[]>("/api/v1/routes", role, {}, { forceRefresh });
}

export function fetchRouteDetail(
  idRuta: string,
  role: RolSistema,
  forceRefresh = false
): Promise<RouteDetailResponse> {
  return apiFetch<RouteDetailResponse>(
    `/api/v1/routes/${idRuta}`,
    role,
    {},
    { forceRefresh }
  );
}

export function createRoute(
  payload: RouteCreatePayload,
  role: RolSistema
): Promise<RouteSummary> {
  return apiFetch<RouteSummary>("/api/v1/routes", role, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchRouteNearestAllies(
  idRuta: string,
  role: RolSistema,
  limit = 3
): Promise<AliadoCercanoItem[]> {
  return apiFetch<AliadoCercanoItem[]>(
    `/api/v1/routes/${idRuta}/nearest-allies?limit=${limit}`,
    role
  );
}

export function fetchRoutesRanking(role: RolSistema): Promise<RouteRankingItem[]> {
  return apiFetch<RouteRankingItem[]>("/api/v1/routes/ranking", role);
}

export function fetchRouteRoadGeometry(
  idRuta: string,
  role: RolSistema,
  limit = 3
): Promise<RoadGeometryItem[]> {
  return apiFetch<RoadGeometryItem[]>(
    `/api/v1/routes/${idRuta}/road-geometry?limit=${limit}&use_osrm=true`,
    role
  );
}

export function fetchRecommendedUnits(
  idRuta: string,
  role: RolSistema
): Promise<RecommendedUnitItem[]> {
  return apiFetch<RecommendedUnitItem[]>(
    `/api/v1/routes/${idRuta}/recommended-units`,
    role
  );
}

export function fetchAllies(
  role: RolSistema,
  filters?: { tipo?: string; radioMinKm?: number }
): Promise<AliadoResponse[]> {
  const params = new URLSearchParams();
  if (filters?.tipo) params.set("tipo", filters.tipo);
  if (filters?.radioMinKm !== undefined && filters.radioMinKm > 0) {
    params.set("radio_min_km", String(filters.radioMinKm));
  }
  const qs = params.toString();
  return apiFetch<AliadoResponse[]>(`/api/v1/allies${qs ? `?${qs}` : ""}`, role);
}

export function createAlly(
  payload: AliadoCreatePayload,
  role: RolSistema
): Promise<AliadoResponse> {
  return apiFetch<AliadoResponse>("/api/v1/allies", role, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Modulo 2: Triangulo No Negociable ---
export function updateSecurityChecklist(
  idRuta: string,
  payload: ChecklistSeguridadPayload,
  role: RolSistema
): Promise<TriangleEvaluationResponse> {
  return apiFetch<TriangleEvaluationResponse>(
    `/api/v1/routes/${idRuta}/security-checklist`,
    role,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export function updateInstitutionalAgreement(
  idRuta: string,
  payload: ConvenioInstitucionalPayload,
  role: RolSistema
): Promise<TriangleEvaluationResponse> {
  return apiFetch<TriangleEvaluationResponse>(
    `/api/v1/routes/${idRuta}/institutional`,
    role,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export function evaluateTriangle(
  idRuta: string,
  payload: TriangleEvaluatePayload,
  role: RolSistema
): Promise<TriangleEvaluationResponse> {
  return apiFetch<TriangleEvaluationResponse>(
    `/api/v1/routes/${idRuta}/evaluate-triangle`,
    role,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// --- Modulo 3: FleetPredict IA ---
export function fetchFleetUnits(
  role: RolSistema,
  forceRefresh = false
): Promise<FleetUnitDetail[]> {
  return apiFetch<FleetUnitDetail[]>(
    "/api/v1/fleet/units",
    role,
    {},
    { forceRefresh }
  );
}

export function fetchDtcCatalog(role: RolSistema): Promise<DtcCatalogResponse> {
  return apiFetch<DtcCatalogResponse>("/api/v1/fleet/dtc-catalog", role);
}

export function ingestTelemetryManual(
  idUnidad: string,
  payload: TelemetryIngestPayload,
  role: RolSistema
): Promise<FleetPredictResponse> {
  return apiFetch<FleetPredictResponse>(
    `/api/v1/fleet/units/${idUnidad}/telemetry`,
    role,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function uploadTelemetryFile(
  idUnidad: string,
  file: File,
  role: RolSistema
): Promise<FleetPredictResponse> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<FleetPredictResponse>(
    `/api/v1/fleet/units/${idUnidad}/telemetry/upload`,
    role,
    {
      method: "POST",
      body: form,
    }
  );
}

export function runFleetPredict(
  idUnidad: string,
  role: RolSistema
): Promise<FleetPredictResponse> {
  return apiFetch<FleetPredictResponse>(
    `/api/v1/fleet/units/${idUnidad}/predict`,
    role,
    {
      method: "POST",
    }
  );
}

export function simulateFleetPredict(
  idUnidad: string,
  payload: TelemetryIngestPayload,
  role: RolSistema
): Promise<FleetPredictResponse> {
  return apiFetch<FleetPredictResponse>(
    `/api/v1/fleet/units/${idUnidad}/simulate`,
    role,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function checkUnitRouteCompatibility(
  idRuta: string,
  idUnidad: string,
  role: RolSistema
): Promise<CompatibilityResult> {
  return apiFetch<CompatibilityResult>("/api/v1/fleet/compatibility/check", role, {
    method: "POST",
    body: JSON.stringify({ id_ruta: idRuta, id_unidad: idUnidad }),
  });
}

export function assignUnitToRoute(
  idRuta: string,
  idUnidad: string,
  role: RolSistema
): Promise<CompatibilityResult> {
  return apiFetch<CompatibilityResult>(
    `/api/v1/fleet/routes/${idRuta}/assign-unit`,
    role,
    {
      method: "POST",
      body: JSON.stringify({ id_unidad: idUnidad }),
    }
  );
}

// --- Modulo 4: Gobernanza y Comparador ---
export function compareRoutes(
  ids: string[],
  role: RolSistema
): Promise<CompareRoutesResponse> {
  const qs = encodeURIComponent(ids.join(","));
  return apiFetch<CompareRoutesResponse>(`/api/v1/routes/compare?ids=${qs}`, role);
}

export function enforceRouteExpiry90Days(
  role: RolSistema
): Promise<ExpiryCheckResponse> {
  return apiFetch<ExpiryCheckResponse>("/api/v1/routes/enforce-expiry", role, {
    method: "POST",
  });
}

export function submitRouteDictamen(
  idRuta: string,
  payload: DictamenPayload,
  role: RolSistema
): Promise<AuditLogEntry> {
  return apiFetch<AuditLogEntry>(`/api/v1/routes/${idRuta}/dictamen`, role, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchRouteAuditLog(
  idRuta: string,
  role: RolSistema
): Promise<AuditLogEntry[]> {
  return apiFetch<AuditLogEntry[]>(`/api/v1/routes/${idRuta}/audit-log`, role);
}

// --- Modulo 5: Handoff TRAXI (RN-06) ---
export function fetchHandoffStatus(
  idRuta: string,
  role: RolSistema
): Promise<HandoffStatusResponse> {
  return apiFetch<HandoffStatusResponse>(
    `/api/v1/routes/${idRuta}/handoff/status`,
    role
  );
}

export function executeHandoffToTraxi(
  idRuta: string,
  role: RolSistema
): Promise<HandoffResponse> {
  return apiFetch<HandoffResponse>(`/api/v1/routes/${idRuta}/handoff`, role, {
    method: "POST",
  });
}

// --- Copiloto IA (Gemini + Deterministico) ---
export function fetchCopilotStatus(
  role: RolSistema
): Promise<CopilotStatusResponse> {
  return apiFetch<CopilotStatusResponse>("/api/v1/copilot/status", role);
}

export function askRoutixCopilot(
  payload: CopilotAskRequest,
  role: RolSistema
): Promise<CopilotAskResponse> {
  return apiFetch<CopilotAskResponse>("/api/v1/copilot/ask", role, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
