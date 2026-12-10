"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Cpu,
  Gauge,
  RefreshCw,
  Wrench,
} from "lucide-react";

import { CompatibilityValidatorPanel } from "@/components/module3/CompatibilityValidatorPanel";
import { ShapContributionChart } from "@/components/module3/ShapContributionChart";
import { TelemetryIngestPanel } from "@/components/module3/TelemetryIngestPanel";
import { VehicleDigitalTwin } from "@/components/module3/VehicleDigitalTwin";
import { WhatIfSimulatorPanel } from "@/components/module3/WhatIfSimulatorPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RiskBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import {
  ApiError,
  fetchDtcCatalog,
  fetchFleetUnits,
  fetchRoutes,
  runFleetPredict,
} from "@/lib/api";
import { cn, formatNumber } from "@/lib/utils";
import type {
  DtcCatalogEntry,
  FleetPredictResponse,
  FleetUnitDetail,
  RouteSummary,
} from "@/types/api";

const SUBSYSTEM_LABELS: Record<string, string> = {
  frenos: "Frenos / ABS",
  inyeccion: "Inyección y Combustible",
  generador_electrico: "Generador Eléctrico del Aula",
  enfriamiento: "Sistema de Enfriamiento",
};

export function FleetPredictModuleView() {
  const { activeRole, hasRole } = useRole();
  const searchParams = useSearchParams();
  const queryUnitId = searchParams.get("unidad");
  const canPredict = hasRole("gestor_flota", "direccion_comite");

  const [units, setUnits] = useState<FleetUnitDetail[]>([]);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [catalog, setCatalog] = useState<DtcCatalogEntry[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [dynamicAlerts, setDynamicAlerts] = useState<string[]>([]);
  const [simulatedPred, setSimulatedPred] = useState<FleetPredictResponse | null>(null);
  const [selectedSubsystem, setSelectedSubsystem] = useState<string | null>(null);

  const [runningInference, setRunningInference] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(
    async (forceRefresh = false) => {
      setError(null);
      try {
        const [unitsData, routesData, catData] = await Promise.all([
          fetchFleetUnits(activeRole, forceRefresh),
          fetchRoutes(activeRole, forceRefresh),
          fetchDtcCatalog(activeRole),
        ]);
        setUnits(unitsData);
        setRoutes(routesData);
        setCatalog(catData.codes);
        setSelectedUnitId((prev) => {
          if (queryUnitId && unitsData.some((u) => u.id_unidad === queryUnitId)) {
            return queryUnitId;
          }
          if (prev && unitsData.some((u) => u.id_unidad === prev)) {
            return prev;
          }
          return unitsData[0]?.id_unidad ?? null;
        });
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Error cargando datos de flota."
        );
      }
    },
    [activeRole, queryUnitId]
  );

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  const selectedUnit = units.find((u) => u.id_unidad === selectedUnitId) ?? null;
  const pred = selectedUnit?.ultima_prediccion ?? null;
  const activePred = simulatedPred ?? pred;
  const visibleOrders = (activePred?.recomendaciones_mantenimiento ?? []).filter((ord) =>
    selectedSubsystem ? ord.subsistema === selectedSubsystem : true
  );

  const applyPredictionInPlace = (newPred: FleetPredictResponse) => {
    setDynamicAlerts(newPred.alertas_tecnicas ?? []);
    setUnits((prev) =>
      prev.map((u) =>
        u.id_unidad === newPred.id_unidad ? { ...u, ultima_prediccion: newPred } : u
      )
    );
    if ((newPred.alertas_tecnicas ?? []).length > 0) {
      void fetchRoutes(activeRole, true).then(setRoutes).catch(() => {});
    }
  };

  const handleRunInference = async () => {
    if (!selectedUnit || !canPredict) return;
    setRunningInference(true);
    setError(null);
    try {
      const res = await runFleetPredict(selectedUnit.id_unidad, activeRole);
      applyPredictionInPlace(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Error ejecutando inferencia XGBoost."
      );
    } finally {
      setRunningInference(false);
    }
  };

  const handlePredictionUpdated = async (newPred: FleetPredictResponse) => {
    applyPredictionInPlace(newPred);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-traxion-muted">
          Selecciona una unidad para inspeccionar su probabilidad de falla a 30–90 días, factores SHAP y compatibilidad RN-02
        </p>

        <Button
          size="sm"
          disabled={!selectedUnit || !canPredict || runningInference}
          onClick={handleRunInference}
        >
          <Cpu className="h-4 w-4" />
          {runningInference ? "Calculando SHAP..." : "Ejecutar Predicción IA (XGBoost + SHAP)"}
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {dynamicAlerts.length > 0 && (
        <div className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            Alertas Dinámicas RN-05 Generadas
          </p>
          {dynamicAlerts.map((a, idx) => (
            <p key={idx}>• {a}</p>
          ))}
        </div>
      )}

      {/* Fleet Selector Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {units.map((u) => {
          const active = u.id_unidad === selectedUnitId;
          const p = u.ultima_prediccion;
          return (
            <button
              key={u.id_unidad}
              type="button"
              onClick={() => {
                setSelectedUnitId(u.id_unidad);
                setDynamicAlerts([]);
                setSimulatedPred(null);
                setSelectedSubsystem(null);
              }}
              className={cn(
                "glass-card rounded-[20px] p-4 text-left transition-all duration-200",
                active
                  ? "bg-white/95 ring-2 ring-[#0088FF]/60 shadow-glass-hover"
                  : "hover:bg-white/85"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-sm font-semibold text-traxion-ink">
                  {u.numero_economico}
                </span>
                <span
                  className={cn(
                    "font-mono text-xs font-bold",
                    active ? "text-[#0062CC]" : "text-traxion-muted"
                  )}
                >
                  {p ? `${(p.probabilidad_falla * 100).toFixed(0)}%` : "—"}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-traxion-muted">
                {u.tipo_unidad} · {u.anio_modelo}
              </p>
              <div className="mt-2.5 flex items-center justify-between">
                <RiskBadge risk={p?.nivel_riesgo} />
              </div>
            </button>
          );
        })}
      </div>

      {selectedUnit && (
        <>
          {/* Interactive SVG Digital Twin synchronized with What-If simulator */}
          <VehicleDigitalTwin
            unit={selectedUnit}
            prediction={activePred}
            isSimulated={Boolean(simulatedPred)}
            selectedSubsystem={selectedSubsystem}
            onSelectSubsystem={setSelectedSubsystem}
          />

          {/* Analytical Row: Prediction + SHAP + Work Orders */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{selectedUnit.numero_economico}</CardTitle>
                  <RiskBadge risk={activePred?.nivel_riesgo} />
                </div>
                <CardDescription>
                  {selectedUnit.tipo_unidad} {selectedUnit.anio_modelo} ·{" "}
                  <span className="font-mono">{formatNumber(selectedUnit.kilometraje_actual)} km</span> ·{" "}
                  <span className="font-mono">{formatNumber(selectedUnit.horas_operacion_total)} h</span>
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-white/80 bg-white/60 p-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-traxion-muted">
                      Probabilidad de Falla (30–90 días)
                    </p>
                    <p className="mt-1 font-display text-3xl font-bold tabular-nums text-traxion-navy">
                      {activePred ? `${(activePred.probabilidad_falla * 100).toFixed(1)}%` : "—"}
                    </p>
                  </div>
                  <div className="text-right">
                    <Gauge className="ml-auto h-6 w-6 text-traxion-emerald" />
                    {activePred?.latencia_ms && (
                      <span className="mt-1 inline-block font-mono text-[10px] text-traxion-muted">
                        {activePred.latencia_ms.toFixed(1)} ms
                      </span>
                    )}
                  </div>
                </div>

                {/* 4 Critical Subsystems */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-traxion-navy">
                    Riesgo por Subsistema Crítico
                  </p>
                  {Object.entries(activePred?.componentes_criticos ?? {}).map(([key, score]) => {
                    const pct = Math.round(score * 100);
                    const isFocused = selectedSubsystem === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedSubsystem(isFocused ? null : key)}
                        className={cn(
                          "w-full space-y-1 rounded-xl px-2 py-1 text-left text-xs transition",
                          isFocused ? "bg-[#E8F4FF]/80 ring-1 ring-[#0088FF]/40" : "hover:bg-white/60"
                        )}
                      >
                        <div className="flex justify-between">
                          <span>{SUBSYSTEM_LABELS[key] || key}</span>
                          <span className="font-mono font-semibold">{pct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              pct >= 75
                                ? "bg-red-600"
                                : pct >= 45
                                  ? "bg-amber-500"
                                  : "bg-traxion-emerald"
                            )}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-traxion-emerald" />
                  <CardTitle>Explicabilidad SHAP (Factores de Riesgo)</CardTitle>
                </div>
                <CardDescription>
                  Rojo incrementa probabilidad de falla · Verde reduce riesgo
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ShapContributionChart factors={activePred?.factores_explicativos_shap ?? []} />
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-traxion-signal" />
                    <CardTitle>Órdenes de Servicio</CardTitle>
                  </div>
                  {selectedSubsystem && (
                    <button
                      type="button"
                      onClick={() => setSelectedSubsystem(null)}
                      className="text-[11px] font-medium text-[#0062CC] hover:underline"
                    >
                      Ver todas
                    </button>
                  )}
                </div>
                <CardDescription>
                  {selectedSubsystem
                    ? `Filtrado: ${SUBSYSTEM_LABELS[selectedSubsystem] ?? selectedSubsystem}`
                    : "Priorizadas por severidad OBD-II"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {visibleOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-3 text-[11px] text-traxion-muted">
                    Sin órdenes activas para este subsistema.
                  </p>
                ) : (
                  visibleOrders.map((ord, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-traxion-border p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            ord.prioridad === "critica" || ord.prioridad === "alta"
                              ? "danger"
                              : ord.prioridad === "media"
                                ? "warning"
                                : "success"
                          }
                        >
                          {ord.prioridad.toUpperCase()}
                        </Badge>
                        <span className="font-mono text-[10px] text-traxion-muted">
                          {ord.subsistema}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-traxion-ink">{ord.orden}</p>
                    </div>
                  ))
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => loadAll(true)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refrescar estado
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Live What-If ML Simulator */}
          <WhatIfSimulatorPanel
            key={`sim-${selectedUnit.id_unidad}`}
            unit={selectedUnit}
            onSimulatedChange={setSimulatedPred}
          />

          {/* Bottom Row: Telemetry Ingest + RN-02 Validator */}
          <div className="grid gap-4 lg:grid-cols-2">
            <TelemetryIngestPanel
              key={selectedUnit.id_unidad}
              unit={selectedUnit}
              catalog={catalog}
              onPredictionUpdated={handlePredictionUpdated}
            />
            <CompatibilityValidatorPanel
              unit={selectedUnit}
              routes={routes}
              onAssigned={() => loadAll(true)}
            />
          </div>
        </>
      )}
    </div>
  );
}
