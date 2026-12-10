"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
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

import { RouteQuickDrawer } from "@/components/dashboard/RouteQuickDrawer";
import { RoutesModuleView } from "@/components/module1/RoutesModuleView";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FlowStatusBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import { ApiError, fetchDashboardKpis, fetchRoutes } from "@/lib/api";
import { cn, formatKm, formatNumber, formatPct } from "@/lib/utils";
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

const BARRIER_LABELS: Record<string, string> = {
  SEGURIDAD_PATIO_ALTA_ALERTA: "Sin patio seguro (Alerta Alto)",
  PERMISO_MUNICIPAL_PENDIENTE: "Permiso municipal pendiente",
  PERMISO_MUNICIPAL_NO_APROBADO: "Permiso municipal pendiente",
  CONVENIO_EDUCATIVO_NO_FIRMADO: "Sin convenio INEA/INAEBA",
  SIN_SOPORTE_MECANICO_EN_COBERTURA: "Sin soporte mecánico en radio",
};

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(255, 255, 255, 0.94)",
  backdropFilter: "blur(16px)",
  borderRadius: "14px",
  border: "1px solid rgba(181, 198, 214, 0.55)",
  boxShadow: "0 10px 30px -10px rgba(15, 23, 42, 0.14)",
  fontSize: "12px",
};

type DashboardTab = "resumen" | "mapa";
type ChartTab = "estatus" | "flota" | "bloqueos";

function getSemaphoreDotClass(route: RouteSummary): { dot: string; label: string; text: string } {
  if (route.tiene_veto_activo || route.semaforo === "Rojo") {
    return {
      dot: "bg-[#FF3B30]",
      label: route.tiene_veto_activo ? "Veto RN-01" : "Rojo",
      text: "text-[#B91C1C]",
    };
  }
  if (route.semaforo === "Amarillo") {
    return { dot: "bg-[#FF9F0A]", label: "Amarillo", text: "text-[#9A5B00]" };
  }
  if (route.semaforo === "Verde") {
    return { dot: "bg-[#00C47E]", label: "Verde", text: "text-[#006B47]" };
  }
  return { dot: "bg-slate-300", label: "Sin evaluar", text: "text-traxion-muted" };
}

export function DashboardView() {
  const { activeRole } = useRole();
  const [viewMode, setViewMode] = useState<DashboardTab>("resumen");
  const [chartTab, setChartTab] = useState<ChartTab>("estatus");
  const [kpis, setKpis] = useState<DashboardKpisResponse | null>(null);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [selectedDrawerRoute, setSelectedDrawerRoute] = useState<RouteSummary | null>(null);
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
        fill: STATUS_COLORS[name] || "#64748B",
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
    <div className="space-y-5">
      {/* Compact Toolbar (No duplicate page title) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Modo de visualización"
          className="glass-segmented inline-flex items-center rounded-full p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "resumen"}
            onClick={() => setViewMode("resumen")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all",
              viewMode === "resumen"
                ? "glass-segmented-active font-semibold text-[#0062CC]"
                : "text-traxion-muted hover:text-traxion-ink"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Resumen Ejecutivo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "mapa"}
            onClick={() => setViewMode("mapa")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all",
              viewMode === "mapa"
                ? "glass-segmented-active font-semibold text-[#0062CC]"
                : "text-traxion-muted hover:text-traxion-ink"
            )}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Mapa en Vivo
          </button>
        </div>

        <div className="flex items-center gap-2">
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
            <PlusCircle className="h-3.5 w-3.5" />
            Nueva Ruta en Mapa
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
          {/* 4 Full-Width KPI Cards */}
          <section aria-label="Indicadores Clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="hover:shadow-glass-hover">
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-traxion-muted">Rutas en Cartera</p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {loading && !kpis ? "—" : <AnimatedCounter value={kpis?.total_rutas ?? 0} />}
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
                  <p className="text-xs font-medium text-traxion-muted">Viabilidad Promedio</p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {averageViability === null ? "—" : <AnimatedCounter value={averageViability} decimals={1} />}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    de 100 · {formatNumber(scoredRoutes.length)} evaluadas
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
                  <p className="text-xs font-medium text-traxion-muted">Flota Lista para Operar</p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-traxion-ink">
                    {fleetReadyPct === null ? "—" : <AnimatedCounter value={fleetReadyPct} decimals={1} suffix="%" />}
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
                  <p className="text-xs font-medium text-traxion-muted">Listas para Handoff TRAXI</p>
                  <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums text-[#007A52]">
                    {loading && !kpis ? "—" : <AnimatedCounter value={kpis?.rutas_listas_handoff ?? 0} />}
                  </p>
                  <p className="mt-1.5 text-xs text-traxion-muted">
                    Cumplen los 3 candados RN-06
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E6FAF2] text-[#007A52]">
                  <Send className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          </section>

          {/* ROI & Executive Preventive Impact Strip */}
          {kpis?.roi_estimado && (
            <section
              aria-label="Impacto Preventivo Routix"
              className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-gradient-to-r from-[#E8F4FF]/70 via-white/75 to-[#E6FAF2]/70 px-6 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/90 text-[#0062CC] shadow-glass-sm">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-traxion-ink">
                    Impacto Preventivo Estimado (Routix + FleetPredict)
                  </p>
                  <p className="text-[11px] text-traxion-muted">
                    Ahorro por rescates carreteros &gt; 50 km evitados y comunidades protegidas antes del despliegue
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <p className="text-[11px] font-medium text-traxion-muted">Ahorro preventivo anual</p>
                  <p className="font-display text-lg font-semibold tabular-nums text-[#0062CC]">
                    <AnimatedCounter
                      value={kpis.roi_estimado.ahorro_preventivo_mxn}
                      prefix="$"
                      suffix=" MXN"
                    />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-traxion-muted">Rescates evitados</p>
                  <p className="font-display text-lg font-semibold tabular-nums text-traxion-ink">
                    <AnimatedCounter value={kpis.roi_estimado.rescates_evitados_anual} suffix=" eventos" />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-traxion-muted">Beneficiarios protegidos</p>
                  <p className="font-display text-lg font-semibold tabular-nums text-[#007A52]">
                    <AnimatedCounter value={kpis.roi_estimado.beneficiarios_protegidos} suffix=" hab." />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-traxion-muted">Cumplimiento vigente</p>
                  <p className="font-display text-lg font-semibold tabular-nums text-traxion-ink">
                    <AnimatedCounter value={kpis.roi_estimado.tasa_cumplimiento_pct} decimals={1} suffix="%" />
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Full-Width 12-Col Split: Clean Portfolio Table (8 cols) + Single Tabbed Analytics (4 cols) */}
          <section className="grid gap-5 xl:grid-cols-12">
            {/* Portfolio Table (5 clean scannable columns) */}
            <Card className="xl:col-span-8">
              <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                  <CardTitle>Cartera de Rutas Candidatas</CardTitle>
                  <CardDescription>
                    Resumen de estado, calificación del Triángulo, unidad asignada y siguiente paso
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode("mapa")}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#0062CC] hover:bg-[#E8F4FF]"
                >
                  Abrir mapa
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </CardHeader>

              <CardContent className="overflow-x-auto p-0">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-slate-200/60 bg-white/40 text-[11px] font-medium uppercase tracking-wider text-traxion-muted">
                    <tr>
                      <th className="px-6 py-3.5">Ruta y Ubicación</th>
                      <th className="px-4 py-3.5">Estado</th>
                      <th className="px-4 py-3.5 text-right">Puntaje</th>
                      <th className="px-4 py-3.5">Unidad y Soporte</th>
                      <th className="px-6 py-3.5 text-right">Siguiente paso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50">
                    {routes.map((route) => {
                      const exceeds50 =
                        route.distancia_soporte_mecanico_km !== null &&
                        route.distancia_soporte_mecanico_km > 50;
                      const sem = getSemaphoreDotClass(route);
                      const needsReview =
                        route.tiene_veto_activo ||
                        route.semaforo === "Rojo" ||
                        route.estatus_flujo === "Condicionada";

                      return (
                        <tr
                          key={route.id_ruta}
                          onClick={() => setSelectedDrawerRoute(route)}
                          className="cursor-pointer transition-colors hover:bg-white/60"
                        >
                          <td className="px-6 py-4">
                            <p className="font-semibold text-traxion-ink">{route.nombre}</p>
                            <p className="mt-0.5 text-[11px] text-traxion-muted">
                              {route.municipio}, {route.estado} ·{" "}
                              <span className="font-mono">
                                {formatNumber(route.poblacion_objetivo)} hab
                              </span>
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex flex-col items-start gap-1">
                              <FlowStatusBadge status={route.estatus_flujo} />
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 pl-1 text-[11px] font-medium",
                                  sem.text
                                )}
                              >
                                <span className={cn("h-2 w-2 rounded-full", sem.dot)} />
                                {sem.label}
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-4 text-right font-mono text-sm font-semibold tabular-nums text-traxion-ink">
                            {route.puntaje_global !== null
                              ? `${route.puntaje_global.toFixed(1)}`
                              : "—"}
                            <span className="text-[11px] font-normal text-traxion-muted">/100</span>
                          </td>

                          <td className="px-4 py-4">
                            <div className="space-y-0.5">
                              <p className="font-mono text-xs font-semibold text-traxion-ink">
                                {route.unidad_numero_economico ?? "Sin unidad"}{" "}
                                {route.unidad_nivel_riesgo && (
                                  <span className="font-sans text-[11px] font-normal text-traxion-muted">
                                    ({route.unidad_nivel_riesgo})
                                  </span>
                                )}
                              </p>
                              <p
                                className={cn(
                                  "inline-flex items-center gap-1 font-mono text-[11px]",
                                  exceeds50
                                    ? "font-semibold text-[#C2410C]"
                                    : "text-traxion-muted"
                                )}
                              >
                                {exceeds50 && (
                                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                Soporte a {formatKm(route.distancia_soporte_mecanico_km)}
                              </p>
                            </div>
                          </td>

                          <td className="px-6 py-4 text-right">
                            <Link
                              href={
                                needsReview
                                  ? `/triangulo?ruta=${route.id_ruta}`
                                  : `/rutas?ruta=${route.id_ruta}`
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-traxion-ink backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0062CC]"
                            >
                              {needsReview ? "Revisar" : "Inspeccionar"}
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

            {/* Single Clean Tabbed Analytics Card */}
            <Card className="flex flex-col xl:col-span-4">
              <CardHeader className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>Analítica Rápida</CardTitle>
                    <CardDescription>
                      Cambia de pestaña para explorar indicadores clave
                    </CardDescription>
                  </div>
                </div>
                <div
                  role="tablist"
                  aria-label="Tipo de gráfica"
                  className="glass-segmented grid grid-cols-3 rounded-full p-1"
                >
                  {(
                    [
                      { id: "estatus", label: "Estatus" },
                      { id: "flota", label: "Flota" },
                      { id: "bloqueos", label: "Bloqueos" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={chartTab === item.id}
                      onClick={() => setChartTab(item.id)}
                      className={cn(
                        "rounded-full py-1.5 text-xs font-medium transition-all",
                        chartTab === item.id
                          ? "glass-segmented-active font-semibold text-[#0062CC]"
                          : "text-traxion-muted hover:text-traxion-ink"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="h-[290px] w-full">
                  {chartTab === "estatus" && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={statusChartData}
                        margin={{ top: 10, right: 10, left: -18, bottom: 26 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: "#6E6E73" }}
                          interval={0}
                          angle={-18}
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

                  {chartTab === "flota" && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={fleetChartData}
                        margin={{ top: 10, right: 10, left: -18, bottom: 8 }}
                      >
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
                  )}

                  {chartTab === "bloqueos" &&
                    (barrierChartData.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-slate-200/80 text-xs text-traxion-muted">
                        Sin vetos preventivos RN-01 activos
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={barrierChartData}
                          layout="vertical"
                          margin={{ top: 10, right: 16, left: 6, bottom: 8 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                          <XAxis
                            type="number"
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#6E6E73" }}
                          />
                          <YAxis
                            dataKey="name"
                            type="category"
                            width={140}
                            tick={{ fontSize: 10, fill: "#1D1D1F" }}
                          />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Bar dataKey="total" name="Incidencias" fill="#FF3B30" radius={[0, 8, 8, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ))}
                </div>

                <div className="rounded-2xl border border-white/80 bg-white/60 px-4 py-3 text-xs text-traxion-muted">
                  {chartTab === "estatus" && (
                    <span>
                      <strong className="text-traxion-ink">Resumen:</strong>{" "}
                      {kpis?.rutas_por_estatus["Aprobada"] ?? 0} ruta(s) aprobada(s) y{" "}
                      {formatNumber(kpis?.poblacion_objetivo_total)} habitantes beneficiados en cartera.
                    </span>
                  )}
                  {chartTab === "flota" && (
                    <span>
                      <strong className="text-traxion-ink">Regla RN-02:</strong> las unidades en riesgo{" "}
                      <strong>Alto</strong> o <strong>Crítico</strong> quedan bloqueadas en rutas a &gt; 50 km.
                    </span>
                  )}
                  {chartTab === "bloqueos" && (
                    <span>
                      <strong className="text-traxion-ink">Vetos RN-01:</strong> impiden liberar rutas
                      sin patio seguro, permiso municipal o cobertura mecánica.
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}

      <RouteQuickDrawer
        route={selectedDrawerRoute}
        onClose={() => setSelectedDrawerRoute(null)}
      />
    </div>
  );
}
