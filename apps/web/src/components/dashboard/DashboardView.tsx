"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Send,
  ShieldAlert,
  Truck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FlowStatusBadge,
  RiskBadge,
  SemaphoreBadge,
} from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import { RoutesModuleView } from "@/components/module1/RoutesModuleView";
import { ApiError, fetchDashboardKpis, fetchRoutes } from "@/lib/api";
import { formatKm, formatNumber, formatPct } from "@/lib/utils";
import type { DashboardKpisResponse, RouteSummary } from "@/types/api";

const STATUS_COLORS: Record<string, string> = {
  Aprobada: "#00C47E",
  Condicionada: "#FF9F0A",
  "En Revision": "#0088FF",
  "En Evaluacion": "#8FA3B8",
  Rechazada: "#FF3B30",
  "Requiere Revalidacion": "#FF6B2C",
};

const FLEET_COLORS: Record<string, string> = {
  Bajo: "#00C47E",
  Medio: "#FF9F0A",
  Alto: "#FF6B2C",
  Critico: "#FF3B30",
};

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(255, 255, 255, 0.92)",
  backdropFilter: "blur(16px)",
  borderRadius: "14px",
  border: "1px solid rgba(181, 198, 214, 0.55)",
  boxShadow: "0 10px 30px -10px rgba(15, 23, 42, 0.14)",
  fontSize: "12px",
};

const BARRIER_LABELS: Record<string, string> = {
  SEGURIDAD_PATIO_ALTA_ALERTA: "Sin patio seguro (Alerta Alto)",
  PERMISO_MUNICIPAL_PENDIENTE: "Permiso municipal pendiente",
  PERMISO_MUNICIPAL_NO_APROBADO: "Permiso municipal pendiente",
  CONVENIO_EDUCATIVO_NO_FIRMADO: "Sin convenio INEA/INAEBA",
  SIN_SOPORTE_MECANICO_EN_COBERTURA: "Sin soporte mecánico en radio",
};

type DashboardTab = "resumen" | "mapa";

export function DashboardView() {
  const { activeRole } = useRole();
  const [viewMode, setViewMode] = useState<DashboardTab>("resumen");
  const [kpis, setKpis] = useState<DashboardKpisResponse | null>(null);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const kpisData = await fetchDashboardKpis(activeRole, forceRefresh);
        setKpis(kpisData);
        if (kpisData.total_rutas <= kpisData.rutas_destacadas.length) {
          setRoutes(kpisData.rutas_destacadas);
        } else {
          const routesData = await fetchRoutes(activeRole, forceRefresh);
          setRoutes(routesData);
        }
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Error inesperado al cargar indicadores ejecutivos.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [activeRole]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const statusChartData = kpis
    ? Object.entries(kpis.rutas_por_estatus).map(([name, total]) => ({
        name,
        total,
        fill: STATUS_COLORS[name] || "#475569",
      }))
    : [];

  const barrierChartData = kpis
    ? Object.entries(kpis.barreras_recurrentes_triangulo).map(([key, total]) => ({
        name: BARRIER_LABELS[key] || key,
        total,
      }))
    : [];

  const fleetChartData = kpis
    ? ["Bajo", "Medio", "Alto", "Critico"].map((nivel) => ({
        nivel,
        unidades: kpis.salud_flota_distribucion[nivel] ?? 0,
        fill: FLEET_COLORS[nivel],
      }))
    : [];

  const highRiskUnitsCount = kpis
    ? (kpis.salud_flota_distribucion["Alto"] ?? 0) +
      (kpis.salud_flota_distribucion["Critico"] ?? 0)
    : 0;
  const scoredRoutes = routes.filter((route) => route.puntaje_global !== null);
  const averageViability =
    scoredRoutes.length > 0
      ? scoredRoutes.reduce((total, route) => total + (route.puntaje_global ?? 0), 0) /
        scoredRoutes.length
      : null;
  const fleetTotal = kpis
    ? Object.values(kpis.salud_flota_distribucion).reduce((total, count) => total + count, 0)
    : 0;
  const fleetReadyPct =
    fleetTotal > 0 && kpis
      ? (((kpis.salud_flota_distribucion["Bajo"] ?? 0) +
          (kpis.salud_flota_distribucion["Medio"] ?? 0)) /
          fleetTotal) *
        100
      : null;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-traxion-ink sm:text-[26px]">
            Resumen Ejecutivo
          </h2>
          <p className="mt-0.5 text-xs text-traxion-muted">
            Viabilidad pre-despliegue, Triángulo No Negociable y salud predictiva de flota
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Vista de inicio"
            className="glass-segmented inline-flex items-center rounded-full p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "resumen"}
              onClick={() => setViewMode("resumen")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                viewMode === "resumen"
                  ? "glass-segmented-active font-semibold text-[#0062CC]"
                  : "text-traxion-muted hover:text-traxion-ink"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Resumen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "mapa"}
              onClick={() => setViewMode("mapa")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                viewMode === "mapa"
                  ? "glass-segmented-active font-semibold text-[#0062CC]"
                  : "text-traxion-muted hover:text-traxion-ink"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Mapa en Vivo
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={loading}
            aria-label="Actualizar indicadores"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
          <Link
            href="/rutas"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] px-4 text-xs font-medium text-white shadow-[0_2px_10px_rgba(0,122,255,0.28)] transition-all hover:brightness-105"
          >
            <MapPin className="h-3.5 w-3.5" />
            Abrir Mapa GIS
          </Link>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200/80 bg-[#FEECEF]/90 px-4 py-3 text-xs text-[#991B1B] backdrop-blur-md"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E12D39]" />
            <div>
              <p className="font-semibold">{error}</p>
              <p className="mt-0.5 opacity-85">
                Inicia FastAPI en otra terminal:{" "}
                <code className="rounded-md bg-white/70 px-1.5 py-0.5 font-mono">
                  cd apps/api; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
                </code>
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadData(true)}>
            Reintentar
          </Button>
        </div>
      )}

      {viewMode === "mapa" ? (
        <RoutesModuleView compact />
      ) : (
        <>
          {/* Executive KPIs */}
          <section aria-label="Indicadores Clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="hover:shadow-glass-hover">
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-traxion-muted">
                    Rutas candidatas
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {loading && !kpis ? "—" : formatNumber(kpis?.total_rutas)}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    <span className="font-medium text-[#007A52]">
                      {kpis?.rutas_por_estatus["Aprobada"] ?? 0} aprobadas
                    </span>{" "}
                    · {kpis?.rutas_por_estatus["Requiere Revalidacion"] ?? 0} por revalidar
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F4FF] text-[#0062CC]">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-glass-hover">
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-traxion-muted">
                    Viabilidad promedio
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {averageViability === null ? "—" : averageViability.toFixed(1)}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    sobre 100 · {formatNumber(scoredRoutes.length)} evaluadas
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6FAF2] text-[#007A52]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-glass-hover">
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-traxion-muted">
                    Flota operativa segura
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {fleetReadyPct === null ? "—" : formatPct(fleetReadyPct)}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    {formatNumber(highRiskUnitsCount)} en riesgo alto/crítico
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF7E6] text-[#B45309]">
                  <Truck className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-glass-hover">
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-traxion-muted">
                    Listas Handoff TRAXI
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-[#007A52]">
                    {loading && !kpis ? "—" : formatNumber(kpis?.rutas_listas_handoff)}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    Candado RN-06 desbloqueado
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6FAF2] text-[#007A52]">
                  <Send className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Recharts Visualizations */}
          <section aria-label="Gráficas Analíticas" className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Rutas por Estatus de Flujo</CardTitle>
                <CardDescription>Distribución actual de expedientes en cartera</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {statusChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-traxion-muted">
                    Sin datos disponibles
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusChartData} margin={{ top: 8, right: 10, left: -16, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: "#6E6E73" }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6E6E73" }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" name="Rutas" radius={[8, 8, 0, 0]}>
                        {statusChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Barreras del Triángulo (RN-01)</CardTitle>
                <CardDescription>Vetos preventivos detectados en campo</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {barrierChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-traxion-muted">
                    Sin vetos activos registrados
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barrierChartData}
                      layout="vertical"
                      margin={{ top: 8, right: 16, left: 10, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#6E6E73" }} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={135}
                        tick={{ fontSize: 10, fill: "#1D1D1F" }}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" name="Incidencias" fill="#FF3B30" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Salud Predictiva de Flota</CardTitle>
                <CardDescription>Clasificación FleetPredict (horizonte 30–90 días)</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fleetChartData} margin={{ top: 8, right: 10, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                    <XAxis dataKey="nivel" tick={{ fontSize: 11, fill: "#6E6E73" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6E6E73" }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="unidades" name="Unidades" radius={[8, 8, 0, 0]}>
                      {fleetChartData.map((entry) => (
                        <Cell key={entry.nivel} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </section>

          {/* Executive Table */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Cartera de Rutas Candidatas</CardTitle>
                <CardDescription>
                  Semáforo de viabilidad, distancia al soporte mecánico y unidad asignada
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setViewMode("mapa")}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#0062CC] hover:bg-[#E8F4FF]"
              >
                Ver en Mapa en Vivo
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-slate-200/60 bg-white/40 text-[11px] font-medium uppercase tracking-wider text-traxion-muted">
                  <tr>
                    <th className="px-6 py-3.5">Ruta / Localidad</th>
                    <th className="px-4 py-3.5">Estatus</th>
                    <th className="px-4 py-3.5">Triángulo</th>
                    <th className="px-4 py-3.5 text-right">Puntaje</th>
                    <th className="px-4 py-3.5 text-right">Soporte</th>
                    <th className="px-4 py-3.5">Unidad</th>
                    <th className="px-6 py-3.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50">
                  {routes.map((route) => {
                    const exceeds50 =
                      route.distancia_soporte_mecanico_km !== null &&
                      route.distancia_soporte_mecanico_km > 50;
                    return (
                      <tr key={route.id_ruta} className="transition-colors hover:bg-white/60">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-traxion-ink">{route.nombre}</p>
                          <p className="mt-0.5 text-[11px] text-traxion-muted">
                            {route.localidad}, {route.municipio}, {route.estado} ·{" "}
                            <span className="font-mono">
                              {formatNumber(route.poblacion_objetivo)} hab ({formatPct(route.rezago_educativo_pct)} rezago)
                            </span>
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <FlowStatusBadge status={route.estatus_flujo} />
                        </td>
                        <td className="px-4 py-4">
                          <SemaphoreBadge
                            semaforo={route.semaforo}
                            hasVeto={route.tiene_veto_activo}
                          />
                        </td>
                        <td className="px-4 py-4 text-right font-mono font-semibold tabular-nums text-traxion-ink">
                          {route.puntaje_global !== null
                            ? `${route.puntaje_global.toFixed(1)}/100`
                            : "—"}
                        </td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums">
                          <span
                            className={
                              exceeds50
                                ? "inline-flex items-center gap-1 font-semibold text-[#C2410C]"
                                : "text-traxion-ink"
                            }
                          >
                            {exceeds50 && (
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {formatKm(route.distancia_soporte_mecanico_km)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col gap-1">
                            {route.unidad_numero_economico && (
                              <span className="font-mono text-[11px] font-semibold text-traxion-ink">
                                {route.unidad_numero_economico}
                              </span>
                            )}
                            <RiskBadge risk={route.unidad_nivel_riesgo} />
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link
                            href={`/rutas?ruta=${route.id_ruta}`}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-traxion-ink backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0062CC]"
                          >
                            Inspeccionar
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
