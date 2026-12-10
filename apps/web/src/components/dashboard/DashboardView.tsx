"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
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
  Aprobada: "#006847",
  Condicionada: "#C97A00",
  "En Revision": "#0B1F3A",
  "En Evaluacion": "#64748B",
  Rechazada: "#B91C1C",
  "Requiere Revalidacion": "#E05A1E",
};

const FLEET_COLORS: Record<string, string> = {
  Bajo: "#006847",
  Medio: "#C97A00",
  Alto: "#E05A1E",
  Critico: "#B91C1C",
};

const BARRIER_LABELS: Record<string, string> = {
  SEGURIDAD_PATIO_ALTA_ALERTA: "Sin patio seguro (Alerta Alto)",
  PERMISO_MUNICIPAL_PENDIENTE: "Permiso municipal pendiente",
  PERMISO_MUNICIPAL_NO_APROBADO: "Permiso municipal pendiente",
  CONVENIO_EDUCATIVO_NO_FIRMADO: "Sin convenio INEA/INAEBA",
  SIN_SOPORTE_MECANICO_EN_COBERTURA: "Sin soporte mecánico en radio",
};

export function DashboardView() {
  const { activeRole } = useRole();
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-traxion-navy">
            Centro de Planeación y Rutas Candidatas
          </h2>
          <p className="text-xs text-traxion-muted">
            Geolocalización, viabilidad logística y salud predictiva de flota
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualizar KPIs
          </Button>
          <Link
            href="/rutas"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-traxion-emerald px-3 text-xs font-semibold text-white shadow-sm hover:bg-[#00553A]"
          >
            <MapPin className="h-3.5 w-3.5" />
            Abrir módulo GIS
          </Link>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <div>
              <p className="font-semibold">{error}</p>
              <p className="mt-0.5 text-red-700">
                Inicia FastAPI en otra terminal:{" "}
                <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono">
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

      {/* Executive KPIs */}
      <section aria-label="Indicadores Clave" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between p-4">
            <div>
              <p className="text-xs font-semibold text-traxion-muted">
                Rutas candidatas
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-traxion-navy">
                {loading && !kpis ? "—" : formatNumber(kpis?.total_rutas)}
              </p>
              <p className="mt-1 text-[11px] text-traxion-muted">
                {kpis?.rutas_por_estatus["Aprobada"] ?? 0} aprobadas ·{" "}
                {kpis?.rutas_por_estatus["Requiere Revalidacion"] ?? 0} por revalidar
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2.5 text-traxion-navy">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4">
            <div>
              <p className="text-xs font-semibold text-traxion-muted">
                Viabilidad promedio
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-traxion-navy">
                {averageViability === null ? "—" : averageViability.toFixed(1)}
              </p>
              <p className="mt-1 text-[11px] text-traxion-muted">
                sobre 100 · {formatNumber(scoredRoutes.length)} rutas evaluadas
              </p>
            </div>
            <div className="rounded-lg bg-traxion-emerald-soft p-2.5 text-traxion-emerald">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4">
            <div>
              <p className="text-xs font-semibold text-traxion-muted">
                Flota de riesgo bajo/medio
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-traxion-navy">
                {fleetReadyPct === null ? "—" : formatPct(fleetReadyPct)}
              </p>
              <p className="mt-1 text-[11px] text-traxion-muted">
                {formatNumber(highRiskUnitsCount)} unidades en riesgo alto/crítico
              </p>
            </div>
            <div className="rounded-lg bg-traxion-emerald-soft p-2.5 text-traxion-emerald">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4">
            <div>
              <p className="text-xs font-semibold text-traxion-muted">
                Handoffs a TRAXI
              </p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums text-traxion-emerald">
                {loading && !kpis ? "—" : formatNumber(kpis?.rutas_listas_handoff)}
              </p>
              <p className="mt-1 text-[11px] text-traxion-muted">
                Candado RN-06 desbloqueado
              </p>
            </div>
            <div className="rounded-lg bg-traxion-emerald-soft p-2.5 text-traxion-emerald">
              <Send className="h-5 w-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-label="Planeación territorial" className="space-y-3">
        <div>
          <h3 className="font-display text-base font-bold text-traxion-navy">
            Rutas Candidatas y Contexto Territorial (GIS)
          </h3>
          <p className="text-xs text-traxion-muted">
            Geolocalización, radios de cobertura, puntos de auxilio y ranking social
          </p>
        </div>
        <RoutesModuleView compact />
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: "#475569" }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Rutas" radius={[6, 6, 0, 0]}>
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={135}
                    tick={{ fontSize: 10, fill: "#334155" }}
                  />
                  <Tooltip />
                  <Bar dataKey="total" name="Incidencias" fill="#B91C1C" radius={[0, 6, 6, 0]} />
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
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="nivel" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip />
                <Bar dataKey="unidades" name="Unidades" radius={[6, 6, 0, 0]}>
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
              Semáforo de viabilidad, distancia al soporte mecánico más cercano y unidad asignada
            </CardDescription>
          </div>
          <Link
            href="/rutas"
            className="inline-flex items-center gap-1 text-xs font-semibold text-traxion-emerald hover:underline"
          >
            Ver en Mapa GIS
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-traxion-border bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-traxion-muted">
              <tr>
                <th className="px-5 py-3">Ruta / Localidad</th>
                <th className="px-4 py-3">Estatus</th>
                <th className="px-4 py-3">Triángulo</th>
                <th className="px-4 py-3 text-right">Puntaje</th>
                <th className="px-4 py-3 text-right">Soporte Mecánico</th>
                <th className="px-4 py-3">Unidad</th>
                <th className="px-5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routes.map((route) => {
                const exceeds50 =
                  route.distancia_soporte_mecanico_km !== null &&
                  route.distancia_soporte_mecanico_km > 50;
                return (
                  <tr key={route.id_ruta} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-traxion-navy">{route.nombre}</p>
                      <p className="text-[11px] text-traxion-muted">
                        {route.localidad}, {route.municipio}, {route.estado} ·{" "}
                        <span className="font-mono">
                          {formatNumber(route.poblacion_objetivo)} hab ({formatPct(route.rezago_educativo_pct)} rezago)
                        </span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <FlowStatusBadge status={route.estatus_flujo} />
                    </td>
                    <td className="px-4 py-3.5">
                      <SemaphoreBadge
                        semaforo={route.semaforo}
                        hasVeto={route.tiene_veto_activo}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-traxion-navy">
                      {route.puntaje_global !== null
                        ? `${route.puntaje_global.toFixed(1)}/100`
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          exceeds50
                            ? "inline-flex items-center gap-1 font-semibold text-traxion-signal"
                            : "text-traxion-ink"
                        }
                      >
                        {exceeds50 && (
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {formatKm(route.distancia_soporte_mecanico_km)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        {route.unidad_numero_economico && (
                          <span className="font-mono text-[11px] font-semibold text-traxion-navy">
                            {route.unidad_numero_economico}
                          </span>
                        )}
                        <RiskBadge risk={route.unidad_nivel_riesgo} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/rutas?ruta=${route.id_ruta}`}
                        className="inline-flex items-center gap-1 rounded-md border border-traxion-border bg-white px-2.5 py-1 text-xs font-semibold text-traxion-navy hover:bg-slate-50"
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
    </div>
  );
}
