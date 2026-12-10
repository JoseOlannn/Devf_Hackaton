"use client";

import { Cpu, Flame, ShieldCheck, Sparkles, Zap } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FleetPredictResponse, FleetUnitDetail } from "@/types/api";

interface VehicleDigitalTwinProps {
  unit: FleetUnitDetail;
  prediction: FleetPredictResponse | null;
  isSimulated: boolean;
  selectedSubsystem: string | null;
  onSelectSubsystem: (subsystem: string | null) => void;
}

interface HotspotConfig {
  key: "enfriamiento" | "inyeccion" | "frenos" | "generador_electrico";
  label: string;
  shortLabel: string;
  x: number;
  y: number;
}

const HOTSPOTS: HotspotConfig[] = [
  { key: "enfriamiento", label: "Enfriamiento / Radiador", shortLabel: "Radiador", x: 112, y: 128 },
  { key: "inyeccion", label: "Inyección y Motor", shortLabel: "Motor", x: 186, y: 114 },
  { key: "frenos", label: "Frenos / Eje ABS", shortLabel: "Frenos ABS", x: 486, y: 182 },
  { key: "generador_electrico", label: "Generador Eléctrico Aula", shortLabel: "Generador", x: 378, y: 66 },
];

function getTone(score: number) {
  if (score >= 0.75) {
    return {
      color: "#FF3B30",
      bg: "bg-[#FEECEF]/95 border-red-300 text-[#991B1B]",
      label: "Crítico",
    };
  }
  if (score >= 0.45) {
    return {
      color: "#FF9F0A",
      bg: "bg-[#FFF7E6]/95 border-amber-300 text-[#92400E]",
      label: "Alerta",
    };
  }
  return {
    color: "#00C47E",
    bg: "bg-[#E6FAF2]/95 border-emerald-300 text-[#006B47]",
    label: "Óptimo",
  };
}

export function VehicleDigitalTwin({
  unit,
  prediction,
  isSimulated,
  selectedSubsystem,
  onSelectSubsystem,
}: VehicleDigitalTwinProps) {
  const isAula = unit.tipo_unidad === "Aula Movil";
  const scores = prediction?.componentes_criticos ?? {
    enfriamiento: 0.15,
    inyeccion: 0.15,
    frenos: 0.15,
    generador_electrico: 0.12,
  };
  const activeDtcs = unit.ultima_telemetria?.codigos_dtc_obd ?? [];

  return (
    <div className="glass-card relative overflow-hidden rounded-[22px] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F4FF] text-[#0062CC]">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-semibold text-traxion-ink">
                Gemelo Digital Mecánico — {unit.numero_economico}
              </h3>
              {isSimulated ? (
                <Badge variant="warning" className="gap-1">
                  <Sparkles className="h-3 w-3" />
                  Vista Simulada What-If
                </Badge>
              ) : (
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Telemetría Real OBD-II
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-traxion-muted">
              Haz clic en cualquier subsistema del vehículo para enfocar órdenes de servicio y riesgo térmico
            </p>
          </div>
        </div>

        {selectedSubsystem && (
          <button
            type="button"
            onClick={() => onSelectSubsystem(null)}
            className="rounded-full border border-slate-200/80 bg-white/85 px-3 py-1 text-[11px] font-medium text-[#0062CC] transition hover:bg-white"
          >
            Mostrar todos los subsistemas
          </button>
        )}
      </div>

      <div className="grid items-center gap-4 lg:grid-cols-12">
        {/* Blueprint SVG del Vehículo */}
        <div className="relative rounded-2xl border border-white/85 bg-gradient-to-b from-slate-50/90 to-slate-100/75 p-3 lg:col-span-8">
          <svg
            viewBox="0 0 640 230"
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Diagrama interactivo de subsistemas de ${unit.numero_economico}`}
          >
            <defs>
              <linearGradient id="twin-body" x1="80" y1="50" x2="570" y2="190" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#DCE7F3" stopOpacity="0.88" />
              </linearGradient>
              <linearGradient id="twin-glass" x1="100" y1="75" x2="540" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.45" />
              </linearGradient>
            </defs>

            {/* Plano de suelo y grilla técnica sutil */}
            <line x1="36" y1="196" x2="604" y2="196" stroke="#94A3B8" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="6 6" />
            <ellipse cx="325" cy="200" rx="235" ry="7" fill="#0F172A" fillOpacity="0.06" />

            {/* Módulo solar / generador superior (exclusivo Aula Móvil o climatización Autobús) */}
            <rect
              x={isAula ? 260 : 280}
              y="46"
              width={isAula ? 190 : 120}
              height="16"
              rx="6"
              fill={isAula ? "#E0F2FE" : "#F1F5F9"}
              stroke="#64748B"
              strokeWidth="1.4"
            />

            {/* Chasis principal */}
            <path
              d="M72 162 L72 114 Q74 86 106 72 L152 62 L548 62 Q566 62 568 82 L568 164 Q568 176 554 176 L86 176 Q72 176 72 162 Z"
              fill="url(#twin-body)"
              stroke="#475569"
              strokeWidth="2"
            />

            {/* Parabrisas y ventanas */}
            <path d="M84 114 Q86 90 112 78 L168 78 L168 118 L84 118 Z" fill="url(#twin-glass)" stroke="#64748B" strokeWidth="1.2" />
            <rect x="182" y="78" width="74" height="36" rx="5" fill="url(#twin-glass)" stroke="#64748B" strokeWidth="1.1" />
            <rect x="268" y="78" width="74" height="36" rx="5" fill="url(#twin-glass)" stroke="#64748B" strokeWidth="1.1" />
            <rect x="354" y="78" width="74" height="36" rx="5" fill="url(#twin-glass)" stroke="#64748B" strokeWidth="1.1" />
            <rect x="440" y="78" width="96" height="36" rx="5" fill="url(#twin-glass)" stroke="#64748B" strokeWidth="1.1" />

            {/* Franja corporativa TRAXION / Routix */}
            <rect x="74" y="130" width="492" height="10" fill="#0088FF" fillOpacity="0.16" />
            <text x="275" y="154" fontSize="11" fontWeight="700" letterSpacing="2" fill="#334155">
              {isAula ? "TRAXI AULA MÓVIL · FLEETPREDICT" : "TRAXI AUTOBÚS · FLEETPREDICT"}
            </text>

            {/* Ruedas */}
            <g>
              <circle cx="154" cy="178" r="22" fill="#1E293B" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="154" cy="178" r="10" fill="#CBD5E1" />
              <circle cx="486" cy="178" r="22" fill="#1E293B" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="486" cy="178" r="10" fill="#CBD5E1" />
            </g>

            {/* Zonas calientes interactivas */}
            {HOTSPOTS.map((spot) => {
              const score = Number(scores[spot.key] ?? 0.15);
              const pct = Math.round(score * 100);
              const tone = getTone(score);
              const isSelected = selectedSubsystem === spot.key;

              return (
                <g
                  key={spot.key}
                  onClick={() => onSelectSubsystem(isSelected ? null : spot.key)}
                  style={{ cursor: "pointer" }}
                >
                  {/* Anillo pulsante si tiene alerta o está seleccionado */}
                  {(score >= 0.45 || isSelected) && (
                    <circle
                      cx={spot.x}
                      cy={spot.y}
                      r={isSelected ? 22 : 18}
                      fill={tone.color}
                      fillOpacity={0.22}
                    />
                  )}
                  <circle
                    cx={spot.x}
                    cy={spot.y}
                    r={isSelected ? 12 : 9.5}
                    fill={tone.color}
                    stroke={isSelected ? "#0F172A" : "#FFFFFF"}
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                  {/* Etiqueta flotante SVG */}
                  <g transform={`translate(${spot.x - 44}, ${spot.y - 34})`}>
                    <rect
                      x="0"
                      y="0"
                      width="88"
                      height="21"
                      rx="10.5"
                      fill="#FFFFFF"
                      fillOpacity="0.94"
                      stroke={isSelected ? "#0088FF" : tone.color}
                      strokeWidth={isSelected ? 1.8 : 1.1}
                    />
                    <text
                      x="44"
                      y="14"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#0F172A"
                    >
                      {spot.shortLabel} {pct}%
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selector rápido + resumen de subsistemas */}
        <div className="space-y-2 lg:col-span-4">
          {HOTSPOTS.map((spot) => {
            const score = Number(scores[spot.key] ?? 0.15);
            const pct = Math.round(score * 100);
            const tone = getTone(score);
            const isSelected = selectedSubsystem === spot.key;
            const relatedDtcs = activeDtcs.filter((d) => d.subsistema === spot.key);

            return (
              <button
                key={spot.key}
                type="button"
                onClick={() => onSelectSubsystem(isSelected ? null : spot.key)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition-all",
                  isSelected
                    ? "border-[#0088FF] bg-[#E8F4FF]/90 shadow-glass-sm"
                    : "border-white/80 bg-white/65 hover:bg-white/90"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {spot.key === "generador_electrico" ? (
                      <Zap className="h-3.5 w-3.5 shrink-0 text-[#0062CC]" />
                    ) : (
                      <Flame className="h-3.5 w-3.5 shrink-0 text-traxion-muted" />
                    )}
                    <span className="truncate font-semibold text-traxion-ink">{spot.label}</span>
                  </div>
                  {relatedDtcs.length > 0 && (
                    <p className="mt-0.5 font-mono text-[10px] text-traxion-muted">
                      DTC: {relatedDtcs.map((d) => d.codigo).join(", ")}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold",
                    tone.bg
                  )}
                >
                  {pct}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
