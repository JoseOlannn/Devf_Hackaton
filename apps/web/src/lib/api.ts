import type {
  AliadoCercanoItem,
  AliadoCreatePayload,
  AliadoResponse,
  DashboardKpisResponse,
  RolSistema,
  RouteCreatePayload,
  RouteDetailResponse,
  RouteRankingItem,
  RouteSummary,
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

async function apiFetch<T>(
  path: string,
  role: RolSistema,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Demo-Role", role);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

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

  return (await response.json()) as T;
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

export function fetchDashboardKpis(role: RolSistema): Promise<DashboardKpisResponse> {
  return apiFetch<DashboardKpisResponse>("/api/v1/dashboard/kpis", role);
}

export function fetchRoutes(role: RolSistema): Promise<RouteSummary[]> {
  return apiFetch<RouteSummary[]>("/api/v1/routes", role);
}

export function fetchRouteDetail(
  idRuta: string,
  role: RolSistema
): Promise<RouteDetailResponse> {
  return apiFetch<RouteDetailResponse>(`/api/v1/routes/${idRuta}`, role);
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
