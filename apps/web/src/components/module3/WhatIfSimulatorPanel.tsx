"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, FlaskConical, Gauge, RotateCcw } from "lucide-react";

import { ShapContributionChart } from "@/components/module3/ShapContributionChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RiskBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import { simulateFleetPredict } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DtcCodeItem, FleetPredictResponse, FleetUnitDetail } from "@/types/api";

const QUICK_DTCS: DtcCodeItem[] = [
  { codigo: "P0217", severidad: "critica", subsistema: "enfriamiento", descripcion: "Sobretemperatura motor" },
  { codigo: "C0035", severidad: "critica", subsistema: "frenos", descripcion: "Falla sensor ABS" },
  { codigo: "P0562", severidad: "alta", subsistema: "generador_electrico", descripcion: "Voltaje bajo sistema" },
  { codigo: "P0300", severidad: "alta", subsistema: "inyeccion", descripcion: "Fallo múltiple encendido" },
];

export function WhatIfSimulatorPanel({
  unit,
  onSimulatedChange,
}: {
  unit: FleetUnitDetail;
  onSimulatedChange?: (sim: FleetPredictResponse | null) => void;
}) {
  const { activeRole } = useRole();
  const baseTel = unit.ultima_telemetria;

  const [temp, setTemp] = useState<number>(baseTel?.temperatura_motor_c ?? 90);
  const [consumo, setConsumo] = useState<number>(baseTel?.consumo_combustible_km_l ?? 4.2);
  const [diasMant, setDiasMant] = useState<number>(baseTel?.dias_desde_ultimo_mantenimiento ?? 30);
  const [fallas, setFallas] = useState<number>(baseTel?.fallas_previas_12m ?? 0);
  const [selectedDtcs, setSelectedDtcs] = useState<string[]>(
    (baseTel?.codigos_dtc_obd ?? []).map((d) => d.codigo)
  );
  const [isDirty, setIsDirty] = useState(false);
  const [simResult, setSimResult] = useState<FleetPredictResponse | null>(null);
  const [simulating, setSimulating] = useState(false);

  const onSimRef = useRef(onSimulatedChange);
  onSimRef.current = onSimulatedChange;

  const resetDefaults = () => {
    const t = unit.ultima_telemetria;
    setTemp(t?.temperatura_motor_c ?? 90);
    setConsumo(t?.consumo_combustible_km_l ?? 4.2);
    setDiasMant(t?.dias_desde_ultimo_mantenimiento ?? 30);
    setFallas(t?.fallas_previas_12m ?? 0);
    setSelectedDtcs((t?.codigos_dtc_obd ?? []).map((d) => d.codigo));
    setIsDirty(false);
    onSimRef.current?.(null);
  };

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setSimulating(true);
      try {
        const dtcItems = QUICK_DTCS.filter((d) => selectedDtcs.includes(d.codigo));
        const res = await simulateFleetPredict(
          unit.id_unidad,
          {
            temperatura_motor_c: temp,
            consumo_combustible_km_l: consumo,
            codigos_dtc_obd: dtcItems,
            dias_desde_ultimo_mantenimiento: diasMant,
            fallas_previas_12m: fallas,
            kilometraje_actual: unit.kilometraje_actual,
            horas_operacion_total: unit.horas_operacion_total,
          },
          activeRole
        );
        if (active) {
          setSimResult(res);
          if (isDirty) {
            onSimRef.current?.(res);
          }
        }
      } catch {
        // Ignore transient simulation errors during rapid slider drag
      } finally {
        if (active) setSimulating(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [unit.id_unidad, unit.kilometraje_actual, unit.horas_operacion_total, temp, consumo, diasMant, fallas, selectedDtcs, activeRole, isDirty]);

  const toggleDtc = (code: string) => {
    setIsDirty(true);
    setSelectedDtcs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  return (
    <Card className="border-[#0088FF]/25 bg-gradient-to-br from-white/80 via-white/70 to-[#E8F4FF]/45">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F4FF] text-[#0062CC]">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Simulador What-If en Vivo (XGBoost + SHAP)</CardTitle>
            <CardDescription>
              Mueve los parámetros de {unit.numero_economico} para probar el impacto IA en tiempo real sin modificar la BD
            </CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="navy">Sin guardar en BD</Badge>
          <Button variant="outline" size="sm" onClick={resetDefaults}>
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar
          </Button>
        </div>
      </CardHeader>

      <CardContent className="grid gap-6 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-4 text-xs lg:col-span-5">
          <div>
            <div className="mb-1 flex justify-between font-medium">
              <span>Temperatura motor (°C)</span>
              <span className="font-mono font-semibold text-traxion-ink">{temp.toFixed(1)} °C</span>
            </div>
            <input
              type="range"
              min={75}
              max={125}
              step={0.5}
              value={temp}
              onChange={(e) => {
                setIsDirty(true);
                setTemp(Number(e.target.value));
              }}
              className="w-full accent-[#0088FF]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-medium">
              <span>Días desde último mantenimiento</span>
              <span className="font-mono font-semibold text-traxion-ink">{diasMant} días</span>
            </div>
            <input
              type="range"
              min={0}
              max={240}
              step={5}
              value={diasMant}
              onChange={(e) => {
                setIsDirty(true);
                setDiasMant(Number(e.target.value));
              }}
              className="w-full accent-[#0088FF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span>Consumo (km/L)</span>
                <span className="font-mono font-semibold">{consumo.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.8}
                max={6.0}
                step={0.1}
                value={consumo}
                onChange={(e) => {
                  setIsDirty(true);
                  setConsumo(Number(e.target.value));
                }}
                className="w-full accent-[#0088FF]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between font-medium">
                <span>Fallas previas (12m)</span>
                <span className="font-mono font-semibold">{fallas}</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={fallas}
                onChange={(e) => {
                  setIsDirty(true);
                  setFallas(Number(e.target.value));
                }}
                className="w-full accent-[#0088FF]"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 font-medium text-traxion-ink">Inyectar códigos de falla OBD-II (SAE J2012)</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DTCS.map((d) => {
                const active = selectedDtcs.includes(d.codigo);
                return (
                  <button
                    key={d.codigo}
                    type="button"
                    onClick={() => toggleDtc(d.codigo)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[11px] font-medium transition-all",
                      active
                        ? "border-red-300 bg-[#FEECEF] font-semibold text-[#B91C1C]"
                        : "border-white/85 bg-white/75 text-traxion-muted hover:text-traxion-ink"
                    )}
                  >
                    {d.codigo} · {d.subsistema.replace("_", " ")}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Live Output */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/85 bg-white/75 p-4 shadow-glass-sm">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-traxion-muted">
                Riesgo proyectado (30–90 días)
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl font-semibold tabular-nums text-traxion-ink">
                  {simResult ? `${(simResult.probabilidad_falla * 100).toFixed(1)}%` : "—"}
                </span>
                <RiskBadge risk={simResult?.nivel_riesgo} />
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-traxion-muted">
              <Gauge className="h-4 w-4 text-[#0088FF]" />
              <span className="font-mono">
                {simulating
                  ? "Recalculando..."
                  : simResult?.latencia_ms
                    ? `${simResult.latencia_ms.toFixed(1)} ms`
                    : "Listo"}
              </span>
            </div>
          </div>

          {simResult?.alertas_tecnicas && simResult.alertas_tecnicas.length > 0 && (
            <div className="space-y-1 rounded-2xl border border-amber-300/80 bg-[#FFF7E6]/90 px-4 py-2.5 text-xs text-[#9A5B00]">
              {simResult.alertas_tecnicas.map((a, idx) => (
                <p key={idx} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{a}</span>
                </p>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-white/85 bg-white/65 p-3">
            <ShapContributionChart factors={simResult?.factores_explicativos_shap ?? []} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
