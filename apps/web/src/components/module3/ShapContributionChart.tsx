"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ShapFactor } from "@/types/api";

export function ShapContributionChart({ factors }: { factors: ShapFactor[] }) {
  if (!factors || factors.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-traxion-muted">
        Sin valores SHAP disponibles. Ejecuta inferencia para calcular explicabilidad.
      </div>
    );
  }

  const chartData = factors.map((f) => ({
    name: f.etiqueta || f.feature,
    shap: Number(f.impacto_shap.toFixed(3)),
    valor: f.valor_actual ?? "—",
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
          <XAxis type="number" tick={{ fontSize: 10, fill: "#6E6E73" }} />
          <YAxis
            dataKey="name"
            type="category"
            width={165}
            tick={{ fontSize: 10, fill: "#1D1D1F" }}
          />
          <Tooltip
            formatter={(val) => [`${Number(val).toFixed(3)}`, "Contribución SHAP"]}
          />
          <ReferenceLine x={0} stroke="#6E6E73" strokeWidth={1.5} />
          <Bar dataKey="shap" name="Impacto SHAP" radius={[6, 6, 6, 6]}>
            {chartData.map((entry) => (
              <Cell
                key={entry.name}
                fill={entry.shap > 0 ? "#FF3B30" : "#00C47E"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
