"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FlowStatusBadge,
  RiskBadge,
  SemaphoreBadge,
} from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import { ApiError, compareRoutes } from "@/lib/api";
import { cn, formatKm, formatNumber, formatPct } from "@/lib/utils";
import type { CompareItem, RouteSummary } from "@/types/api";

export function RouteComparatorPanel({ routes }: { routes: RouteSummary[] }) {
  const { activeRole } = useRole();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [items, setItems] = useState<CompareItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (routes.length > 0 && selectedIds.length === 0) {
      setSelectedIds(routes.slice(0, 4).map((r) => r.id_ruta));
    }
  }, [routes, selectedIds.length]);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setItems([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    compareRoutes(selectedIds, activeRole)
      .then((res) => {
        if (active) setItems(res.rutas);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Error al comparar rutas seleccionadas."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedIds, activeRole]);

  const toggleRoute = (idRuta: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(idRuta)) {
        return prev.length > 1 ? prev.filter((id) => id !== idRuta) : prev;
      }
      if (prev.length >= 4) return prev;
      return [...prev, idRuta];
    });
  };

  const chartData = items.map((r) => ({
    nombre: r.nombre.length > 22 ? `${r.nombre.slice(0, 20)}…` : r.nombre,
    Seguridad: r.score_seguridad ?? 0,
    "Soporte Técnico": r.score_soporte_tecnico ?? 0,
    Institucional: r.score_institucional ?? 0,
  }));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Comparador Multicriterio (hasta 4 rutas)</CardTitle>
            <CardDescription>
              Selecciona hasta 4 rutas candidatas para evaluar pilares, soporte y salud de unidad lado a lado
            </CardDescription>
          </div>
          <Badge variant="navy">{selectedIds.length} / 4 seleccionadas</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {routes.map((r) => {
              const selected = selectedIds.includes(r.id_ruta);
              const atLimit = selectedIds.length >= 4 && !selected;
              return (
                <button
                  key={r.id_ruta}
                  type="button"
                  disabled={atLimit}
                  onClick={() => toggleRoute(r.id_ruta)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-all",
                    selected
                      ? "border-[#0088FF]/40 bg-[#E8F4FF]/95 text-[#005BB5] shadow-glass-sm"
                      : "border-white/80 bg-white/70 text-traxion-ink hover:bg-white",
                    atLimit && "cursor-not-allowed opacity-45"
                  )}
                >
                  {selected ? "✓ " : ""}
                  {r.nombre}
                </button>
              );
            })}
          </div>

          {error && (
            <div role="alert" className="rounded-2xl border border-red-200/80 bg-[#FEECEF]/90 p-3 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {chartData.length > 0 && (
            <div className="h-64 w-full rounded-2xl border border-white/80 bg-white/55 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="nombre" tick={{ fontSize: 10, fill: "#1D1D1F" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#6E6E73" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Seguridad" fill="#0088FF" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Soporte Técnico" fill="#7E96AE" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Institucional" fill="#00C47E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {loading ? (
            <p className="text-xs text-traxion-muted">Cargando comparativa...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-traxion-border bg-slate-50">
                    <th className="px-4 py-3 font-semibold text-traxion-muted">Criterio</th>
                    {items.map((item) => (
                      <th key={item.id_ruta} className="px-4 py-3 font-display font-bold text-traxion-navy">
                        {item.nombre}
                        <span className="mt-0.5 block font-sans text-[11px] font-normal text-traxion-muted">
                          {item.estado} · {item.tipo_operacion}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Estatus de Flujo</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5">
                        <FlowStatusBadge status={item.estatus_flujo} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Semáforo Triángulo</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5">
                        <SemaphoreBadge semaforo={item.semaforo} hasVeto={item.tiene_veto_activo} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Puntaje Global</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5 font-mono font-bold text-traxion-navy">
                        {item.puntaje_global !== null ? `${item.puntaje_global.toFixed(1)}/100` : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-traxion-muted">Seguridad / Soporte / Inst.</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5 font-mono text-[11px]">
                        {(item.score_seguridad ?? 0).toFixed(0)} /{" "}
                        {(item.score_soporte_tecnico ?? 0).toFixed(0)} /{" "}
                        {(item.score_institucional ?? 0).toFixed(0)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Distancia a Soporte</td>
                    {items.map((item) => {
                      const over50 =
                        item.distancia_soporte_mecanico_km !== null &&
                        item.distancia_soporte_mecanico_km > 50;
                      return (
                        <td key={item.id_ruta} className="px-4 py-2.5 font-mono">
                          <span className={over50 ? "inline-flex items-center gap-1 font-semibold text-traxion-signal" : ""}>
                            {over50 && <ShieldAlert className="h-3.5 w-3.5" />}
                            {formatKm(item.distancia_soporte_mecanico_km)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Beneficiarios / Rezago</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5 font-mono">
                        {formatNumber(item.poblacion_objetivo)} ({formatPct(item.rezago_educativo_pct)})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-traxion-navy">Unidad y Salud FleetPredict</td>
                    {items.map((item) => (
                      <td key={item.id_ruta} className="px-4 py-2.5">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-[11px] font-semibold">
                            {item.unidad_numero_economico ?? "Sin asignar"}
                            {item.unidad_probabilidad_falla !== null
                              ? ` (${(item.unidad_probabilidad_falla * 100).toFixed(0)}%)`
                              : ""}
                          </span>
                          <RiskBadge risk={item.unidad_nivel_riesgo} />
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
