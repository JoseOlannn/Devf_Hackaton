"use client";

import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface TriangleRadarChartProps {
  seguridad: number;
  soporteTecnico: number;
  institucional: number;
  factoresExternos: number;
  hasVeto: boolean;
}

export function TriangleRadarChart({
  seguridad,
  soporteTecnico,
  institucional,
  factoresExternos,
  hasVeto,
}: TriangleRadarChartProps) {
  const data = [
    { eje: "Seguridad", puntaje: seguridad, umbral: 75 },
    { eje: "Soporte Técnico", puntaje: soporteTecnico, umbral: 75 },
    { eje: "Institucional", puntaje: institucional, umbral: 75 },
    { eje: "Fact. Externos", puntaje: factoresExternos, umbral: 75 },
  ];

  const strokeColor = hasVeto ? "#FF3B30" : "#0088FF";
  const fillColor = hasVeto ? "#FF3B30" : "#00C47E";

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="rgba(148,163,184,0.35)" />
          <PolarAngleAxis
            dataKey="eje"
            tick={{ fill: "#1D1D1F", fontSize: 11, fontWeight: 600 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: "#6E6E73" }}
          />
          <Radar
            name="Umbral Mínimo (75)"
            dataKey="umbral"
            stroke="#94A3B8"
            strokeDasharray="4 4"
            fill="#B5C6D6"
            fillOpacity={0.14}
          />
          <Radar
            name="Evaluación Ruta"
            dataKey="puntaje"
            stroke={strokeColor}
            strokeWidth={2.5}
            fill={fillColor}
            fillOpacity={0.28}
          />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
