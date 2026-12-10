"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SemaphoreBadge } from "@/components/ui/status-badge";
import { formatKm, formatNumber, formatPct } from "@/lib/utils";
import type { RouteRankingItem } from "@/types/api";

export function SocialRankingPanel({
  ranking,
  onSelectRoute,
}: {
  ranking: RouteRankingItem[];
  onSelectRoute: (idRuta: string) => void;
}) {
  const scatterData = ranking.map((item) => ({
    nombre: item.nombre,
    viabilidad: item.puntaje_viabilidad,
    prioridadSocial: item.indice_prioridad_social,
    poblacion: item.poblacion_objetivo,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Ranking Automático: Impacto Social vs. Viabilidad</CardTitle>
          <CardDescription>
            Prioriza rutas combinando población beneficiaria, rezago INEA y puntaje del Triángulo
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-slate-200/60 bg-white/40 text-[11px] font-medium uppercase tracking-wider text-traxion-muted">
              <tr>
                <th className="px-4 py-3.5">#</th>
                <th className="px-4 py-3.5">Ruta Candidata</th>
                <th className="px-4 py-3.5 text-right">Beneficiarios / Rezago</th>
                <th className="px-4 py-3.5 text-right">Prioridad Social</th>
                <th className="px-4 py-3.5 text-right">Viabilidad</th>
                <th className="px-4 py-3.5 text-right">Score Global</th>
                <th className="px-4 py-3.5">Semáforo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {ranking.map((item) => (
                <tr
                  key={item.id_ruta}
                  onClick={() => onSelectRoute(item.id_ruta)}
                  className="cursor-pointer transition-colors hover:bg-[#E8F4FF]/45"
                >
                  <td className="px-4 py-3.5 font-mono font-bold text-traxion-ink">
                    #{item.posicion}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-traxion-ink">{item.nombre}</p>
                    <p className="text-[11px] text-traxion-muted">
                      {item.estado} · Soporte {formatKm(item.distancia_soporte_mecanico_km)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {formatNumber(item.poblacion_objetivo)} ({formatPct(item.rezago_educativo_pct)})
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-traxion-ink">
                    {item.indice_prioridad_social.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {item.puntaje_viabilidad.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#0062CC]">
                    {item.score_combinado.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5">
                    <SemaphoreBadge semaforo={item.semaforo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Matriz Social vs. Logística</CardTitle>
          <CardDescription>
            Eje X: Viabilidad logística · Eje Y: Prioridad social
          </CardDescription>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 16, bottom: 16, left: -12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
              <XAxis
                type="number"
                dataKey="viabilidad"
                name="Viabilidad"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#6E6E73" }}
              />
              <YAxis
                type="number"
                dataKey="prioridadSocial"
                name="Prioridad Social"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#6E6E73" }}
              />
              <ZAxis type="number" dataKey="poblacion" range={[90, 320]} name="Población" />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} />
              <Scatter name="Rutas" data={scatterData} fill="#0088FF" />
            </ScatterChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
