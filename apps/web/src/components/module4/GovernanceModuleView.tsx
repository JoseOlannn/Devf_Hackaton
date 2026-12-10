"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Gavel,
  History,
  Scale,
} from "lucide-react";

import { AuditTimeline } from "@/components/module4/AuditTimeline";
import { DictamenModal } from "@/components/module4/DictamenModal";
import { RouteComparatorPanel } from "@/components/module4/RouteComparatorPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlowStatusBadge, SemaphoreBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import {
  ApiError,
  enforceRouteExpiry90Days,
  fetchRouteAuditLog,
  fetchRoutes,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AuditLogEntry, ExpiryCheckResponse, RouteSummary } from "@/types/api";

type GovTab = "comparador" | "dictamen";

export function GovernanceModuleView() {
  const { activeRole, hasRole } = useRole();
  const searchParams = useSearchParams();
  const queryRouteId = searchParams.get("ruta");

  const [tab, setTab] = useState<GovTab>("comparador");
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [checkingExpiry, setCheckingExpiry] = useState(false);
  const [expiryReport, setExpiryReport] = useState<ExpiryCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEnforceExpiry = hasRole("direccion_comite", "planeador_rutas");

  const loadRoutes = useCallback(async () => {
    setError(null);
    try {
      const list = await fetchRoutes(activeRole);
      setRoutes(list);
      setSelectedRouteId((prev) => {
        if (queryRouteId && list.some((r) => r.id_ruta === queryRouteId)) return queryRouteId;
        if (prev && list.some((r) => r.id_ruta === prev)) return prev;
        return list[0]?.id_ruta ?? null;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Error cargando rutas.");
    }
  }, [activeRole, queryRouteId]);

  useEffect(() => {
    loadRoutes();
  }, [loadRoutes]);

  const loadAudit = useCallback(
    async (idRuta: string) => {
      try {
        const entries = await fetchRouteAuditLog(idRuta, activeRole);
        setAuditEntries(entries);
      } catch {
        setAuditEntries([]);
      }
    },
    [activeRole]
  );

  useEffect(() => {
    if (selectedRouteId) {
      loadAudit(selectedRouteId);
    }
  }, [selectedRouteId, loadAudit]);

  const handleEnforceExpiry = async () => {
    if (!canEnforceExpiry) return;
    setCheckingExpiry(true);
    setError(null);
    try {
      const report = await enforceRouteExpiry90Days(activeRole);
      setExpiryReport(report);
      await loadRoutes();
      if (selectedRouteId) await loadAudit(selectedRouteId);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Error ejecutando vigencia RN-04."
      );
    } finally {
      setCheckingExpiry(false);
    }
  };

  const selectedRoute = routes.find((r) => r.id_ruta === selectedRouteId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-traxion-ink">
            Gobernanza y Comparador
          </h2>
          <p className="mt-0.5 text-xs text-traxion-muted">
            Comparador multicriterio (≤ 4 rutas), dictamen con justificación RN-03, vigencia 90 días RN-04 y bitácora inmutable
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          disabled={!canEnforceExpiry || checkingExpiry}
          onClick={handleEnforceExpiry}
        >
          <CalendarClock className="h-4 w-4 text-traxion-signal" />
          {checkingExpiry ? "Verificando..." : "Ejecutar Vigencia 90 Días (RN-04)"}
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          {error}
        </div>
      )}

      {expiryReport && (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl border px-4 py-3 text-xs",
            expiryReport.total_degradadas > 0
              ? "border-orange-300 bg-orange-50 text-orange-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          )}
        >
          {expiryReport.total_degradadas > 0 ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-traxion-signal" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-traxion-emerald" />
          )}
          <div>
            <p className="font-semibold">
              Regla RN-04 ejecutada: {expiryReport.total_degradadas} ruta(s) degradada(s) a Requiere Revalidación.
            </p>
            {expiryReport.rutas_degradadas.map((r) => (
              <p key={r.id_ruta} className="text-[11px]">
                • <strong>{r.nombre}</strong> ({r.dias_transcurridos} días sin despliegue físico; anterior: {r.estado_anterior}).
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Vistas de Gobernanza"
        className="glass-segmented inline-flex flex-wrap items-center rounded-full p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "comparador"}
          onClick={() => setTab("comparador")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
            tab === "comparador"
              ? "glass-segmented-active font-semibold text-[#0062CC]"
              : "text-traxion-muted hover:text-traxion-ink"
          )}
        >
          <Scale className="h-3.5 w-3.5" />
          Comparador Multicriterio (≤ 4)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "dictamen"}
          onClick={() => setTab("dictamen")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
            tab === "dictamen"
              ? "glass-segmented-active font-semibold text-[#0062CC]"
              : "text-traxion-muted hover:text-traxion-ink"
          )}
        >
          <History className="h-3.5 w-3.5" />
          Dictaminación RN-03 y Bitácora
        </button>
      </div>

      {tab === "comparador" && <RouteComparatorPanel routes={routes} />}

      {tab === "dictamen" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {routes.map((r) => {
              const active = r.id_ruta === selectedRouteId;
              return (
                <button
                  key={r.id_ruta}
                  type="button"
                  onClick={() => setSelectedRouteId(r.id_ruta)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-all",
                    active
                      ? "border-[#0088FF]/40 bg-[#E8F4FF]/95 text-[#005BB5] shadow-glass-sm"
                      : "border-white/80 bg-white/70 text-traxion-ink hover:bg-white"
                  )}
                >
                  {r.nombre}
                </button>
              );
            })}
          </div>

          {selectedRoute && (
            <>
              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <FlowStatusBadge status={selectedRoute.estatus_flujo} />
                      <SemaphoreBadge
                        semaforo={selectedRoute.semaforo}
                        hasVeto={selectedRoute.tiene_veto_activo}
                      />
                    </div>
                    <CardTitle className="pt-2">{selectedRoute.nombre}</CardTitle>
                    <CardDescription>
                      Puntaje global:{" "}
                      <strong className="font-mono">
                        {selectedRoute.puntaje_global !== null
                          ? `${selectedRoute.puntaje_global.toFixed(1)}/100`
                          : "Sin evaluar"}
                      </strong>{" "}
                      · Unidad:{" "}
                      <strong className="font-mono">
                        {selectedRoute.unidad_numero_economico ?? "Sin asignar"}
                      </strong>
                    </CardDescription>
                  </div>

                  <Button onClick={() => setModalOpen(true)}>
                    <Gavel className="h-4 w-4" />
                    Emitir Dictamen Colegiado (RN-03)
                  </Button>
                </CardHeader>
                <CardContent>
                  <h4 className="mb-4 font-display text-sm font-bold text-traxion-navy">
                    Línea de Tiempo Inmutable (<code className="font-mono">BitacoraDecision</code>)
                  </h4>
                  <AuditTimeline entries={auditEntries} />
                </CardContent>
              </Card>

              <DictamenModal
                open={modalOpen}
                route={selectedRoute}
                onClose={() => setModalOpen(false)}
                onSubmitted={(entry) => {
                  setModalOpen(false);
                  setAuditEntries((prev) => [entry, ...prev]);
                  setRoutes((prev) =>
                    prev.map((r) =>
                      r.id_ruta === entry.id_ruta
                        ? { ...r, estatus_flujo: entry.estado_nuevo }
                        : r
                    )
                  );
                  void loadRoutes();
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
