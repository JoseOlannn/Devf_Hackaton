"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Link2, ShieldAlert, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { useRole } from "@/context/RoleContext";
import { ApiError, assignUnitToRoute, checkUnitRouteCompatibility } from "@/lib/api";
import { cn, formatKm } from "@/lib/utils";
import type { CompatibilityResult, FleetUnitDetail, RouteSummary } from "@/types/api";

interface CompatibilityValidatorPanelProps {
  unit: FleetUnitDetail;
  routes: RouteSummary[];
  onAssigned: () => void;
}

export function CompatibilityValidatorPanel({
  unit,
  routes,
  onAssigned,
}: CompatibilityValidatorPanelProps) {
  const { activeRole, hasRole } = useRole();
  const canAssign = hasRole("gestor_flota", "direccion_comite");

  const [selectedRouteId, setSelectedRouteId] = useState<string>("");
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (routes.length > 0 && !selectedRouteId) {
      const costa = routes.find((r) => r.nombre.toLowerCase().includes("costa"));
      setSelectedRouteId(costa?.id_ruta ?? routes[0].id_ruta);
    }
  }, [routes, selectedRouteId]);

  const runCheck = useCallback(async () => {
    if (!selectedRouteId) return;
    setChecking(true);
    setFeedback(null);
    try {
      const res = await checkUnitRouteCompatibility(
        selectedRouteId,
        unit.id_unidad,
        activeRole
      );
      setResult(res);
    } catch (err) {
      setResult(null);
      setFeedback({
        ok: false,
        msg: err instanceof ApiError ? err.message : "Error validando compatibilidad RN-02.",
      });
    } finally {
      setChecking(false);
    }
  }, [selectedRouteId, unit.id_unidad, activeRole]);

  useEffect(() => {
    runCheck();
  }, [runCheck]);

  const handleAssign = async () => {
    if (!selectedRouteId || !canAssign) return;
    setAssigning(true);
    setFeedback(null);
    try {
      const res = await assignUnitToRoute(selectedRouteId, unit.id_unidad, activeRole);
      setResult(res);
      setFeedback({
        ok: true,
        msg: `Unidad ${res.numero_economico} asignada exitosamente a la ruta.`,
      });
      onAssigned();
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof ApiError ? err.message : "Asignación bloqueada por regla RN-02.",
      });
    } finally {
      setAssigning(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle>Validador Unidad-Ruta (Regla RN-02)</CardTitle>
            <CardDescription>
              Prohíbe asignar unidades con riesgo Alto/Crítico a rutas con soporte &gt; 50 km
            </CardDescription>
          </div>
          <Badge variant="navy">Límite 50.0 km</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        <div>
          <Label htmlFor="rn02-route">Ruta Candidata a Validar</Label>
          <Select
            id="rn02-route"
            value={selectedRouteId}
            onChange={(e) => setSelectedRouteId(e.target.value)}
          >
            {routes.map((r) => (
              <option key={r.id_ruta} value={r.id_ruta}>
                {r.nombre} — Soporte {formatKm(r.distancia_soporte_mecanico_km)} ({r.estatus_flujo})
              </option>
            ))}
          </Select>
        </div>

        {checking && (
          <p className="text-traxion-muted">Evaluando distancia vial y nivel de riesgo...</p>
        )}

        {result && (
          <div
            className={cn(
              "space-y-2.5 rounded-xl border p-4",
              result.compatible
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-red-300 bg-red-50 text-red-950"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                {result.compatible ? (
                  <CheckCircle2 className="h-5 w-5 text-traxion-emerald" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-700" />
                )}
                <span>
                  {result.compatible
                    ? "COMPATIBLE — Asignación Permitida"
                    : `BLOQUEADO POR ${result.regla_violada ?? "RN-02"}`}
                </span>
              </div>
              <Badge variant={result.compatible ? "success" : "danger"}>
                Riesgo {result.nivel_riesgo_unidad}
              </Badge>
            </div>

            <p className="text-xs leading-relaxed">{result.mensaje}</p>

            <div className="grid grid-cols-3 gap-2 rounded-lg bg-white/80 p-2.5 font-mono text-[11px]">
              <div>
                <span className="block text-[10px] text-slate-500">Geodésica</span>
                <strong>{result.distancia_geodesica_km.toFixed(2)} km</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">Vial (OSRM/est.)</span>
                <strong>{result.distancia_vial_km.toFixed(2)} km</strong>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500">Umbral RN-02</span>
                <strong>{result.limite_rn02_km.toFixed(1)} km</strong>
              </div>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={cn(
              "rounded-lg border px-3 py-2 text-xs font-medium",
              feedback.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900"
            )}
          >
            {feedback.msg}
          </div>
        )}

        {!canAssign && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Cambia a <strong>Gestor de Flota</strong> o <strong>Dirección</strong> para confirmar asignación.
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={runCheck} disabled={checking}>
            Revalidar RN-02
          </Button>
          <Button
            size="sm"
            variant={result && !result.compatible ? "danger" : "primary"}
            disabled={!canAssign || !result?.compatible || assigning}
            onClick={handleAssign}
          >
            <Link2 className="h-4 w-4" />
            {assigning ? "Asignando..." : `Asignar ${unit.numero_economico} a Ruta`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
