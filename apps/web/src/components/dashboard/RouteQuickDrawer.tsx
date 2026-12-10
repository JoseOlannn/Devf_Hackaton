"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LockOpen,
  MapPin,
  ShieldAlert,
  Truck,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { FlowStatusBadge, SemaphoreBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import { fetchHandoffStatus, fetchRouteDetail } from "@/lib/api";
import { formatKm, formatNumber } from "@/lib/utils";
import type {
  HandoffStatusResponse,
  RouteDetailResponse,
  RouteSummary,
} from "@/types/api";

interface RouteQuickDrawerProps {
  route: RouteSummary | null;
  onClose: () => void;
}

export function RouteQuickDrawer({ route, onClose }: RouteQuickDrawerProps) {
  const { activeRole } = useRole();
  const [detail, setDetail] = useState<RouteDetailResponse | null>(null);
  const [handoff, setHandoff] = useState<HandoffStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!route) {
      setDetail(null);
      setHandoff(null);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      fetchRouteDetail(route.id_ruta, activeRole),
      fetchHandoffStatus(route.id_ruta, activeRole),
    ])
      .then(([d, h]) => {
        if (!active) return;
        setDetail(d);
        setHandoff(h);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [route, activeRole]);

  if (!route) return null;

  const evalTri = detail?.evaluacion_triangulo;
  const activeVetos = evalTri?.detalle_veto ?? [];

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle rápido de ${route.nombre}`}
    >
      <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm" onClick={onClose} />

      <aside className="glass-modal animate-slide-in-right relative z-10 flex h-full w-full max-w-lg flex-col border-l border-white/90">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FlowStatusBadge status={route.estatus_flujo} />
              <SemaphoreBadge
                semaforo={route.semaforo}
                hasVeto={route.tiene_veto_activo}
              />
            </div>
            <h2 className="mt-2 truncate font-display text-lg font-semibold text-traxion-ink">
              {route.nombre}
            </h2>
            <p className="text-xs text-traxion-muted">
              {route.localidad}, {route.municipio}, {route.estado} ·{" "}
              {formatNumber(route.poblacion_objetivo)} hab. ({route.rezago_educativo_pct}% rezago)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-traxion-muted hover:bg-slate-200/60 hover:text-traxion-ink"
            aria-label="Cerrar panel de ruta"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
          {/* Sub-scores del Triángulo */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-white/85 bg-white/75 p-3">
              <p className="text-[10px] font-medium text-traxion-muted">Seguridad</p>
              <p className="mt-1 font-display text-lg font-semibold tabular-nums text-traxion-ink">
                {evalTri ? `${evalTri.score_seguridad.toFixed(0)}/100` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/85 bg-white/75 p-3">
              <p className="text-[10px] font-medium text-traxion-muted">Soporte Técnico</p>
              <p className="mt-1 font-display text-lg font-semibold tabular-nums text-traxion-ink">
                {evalTri ? `${evalTri.score_soporte_tecnico.toFixed(0)}/100` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/85 bg-white/75 p-3">
              <p className="text-[10px] font-medium text-traxion-muted">Institucional</p>
              <p className="mt-1 font-display text-lg font-semibold tabular-nums text-traxion-ink">
                {evalTri ? `${evalTri.score_institucional.toFixed(0)}/100` : "—"}
              </p>
            </div>
          </div>

          {/* Candado RN-06 */}
          <div className="rounded-2xl border border-white/90 bg-white/75 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-traxion-ink">
                {handoff?.eligible ? (
                  <LockOpen className="h-4 w-4 text-[#007A52]" />
                ) : (
                  <Lock className="h-4 w-4 text-[#C2410C]" />
                )}
                Estado para Handoff TRAXI (RN-06)
              </span>
              {loading && <span className="text-[11px] text-traxion-muted">Cargando...</span>}
            </div>

            {handoff?.eligible ? (
              <p className="flex items-center gap-1.5 text-[#065F46]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Lista para emitir a Traxi Business y Audit ({handoff.dias_vigencia_restantes ?? 90}d vigentes).
              </p>
            ) : (
              <ul className="space-y-1 text-[11px] text-[#991B1B]">
                {(handoff?.bloqueantes ?? []).map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Vetos activos RN-01 */}
          {activeVetos.length > 0 && (
            <div className="rounded-2xl border border-red-200/80 bg-[#FEECEF]/90 p-4 space-y-1.5 text-[#991B1B]">
              <p className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-4 w-4" />
                Vetos Preventivos Activos (RN-01)
              </p>
              {activeVetos.map((v, idx) => (
                <p key={idx} className="text-[11px]">
                  • {v.mensaje}
                </p>
              ))}
            </div>
          )}

          {/* Soporte y Unidad */}
          <div className="rounded-2xl border border-white/85 bg-white/75 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-traxion-ink">
                <MapPin className="h-4 w-4 text-[#0088FF]" />
                Soporte mecánico más cercano
              </span>
              <span className="font-mono font-semibold text-traxion-ink">
                {formatKm(route.distancia_soporte_mecanico_km)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-traxion-ink">
                <Truck className="h-4 w-4 text-[#007A52]" />
                Unidad preasignada
              </span>
              <Badge variant={route.unidad_numero_economico ? "navy" : "neutral"}>
                {route.unidad_numero_economico
                  ? `${route.unidad_numero_economico} (${route.unidad_nivel_riesgo})`
                  : "Sin asignar"}
              </Badge>
            </div>
          </div>
        </div>

        {/* Footer Quick Actions */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200/60 bg-white/80 p-4">
          <Link
            href={`/rutas?ruta=${route.id_ruta}`}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-traxion-ink hover:bg-slate-50"
          >
            Mapa GIS + OSRM
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/triangulo?ruta=${route.id_ruta}`}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-traxion-ink hover:bg-slate-50"
          >
            Triángulo RN-01
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/gobernanza?ruta=${route.id_ruta}`}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-traxion-ink hover:bg-slate-50"
          >
            Gobernanza RN-03
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/handoff?ruta=${route.id_ruta}`}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] px-3 py-2 text-xs font-semibold text-white shadow-glass-sm hover:brightness-105"
          >
            Handoff TRAXI
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
