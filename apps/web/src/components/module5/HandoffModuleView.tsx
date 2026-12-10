"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Download,
  Lock,
  LockOpen,
  Printer,
  Send,
  ShieldAlert,
  XCircle,
} from "lucide-react";

import { ExecutiveTechnicalSheet } from "@/components/module5/ExecutiveTechnicalSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlowStatusBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import {
  ApiError,
  executeHandoffToTraxi,
  fetchHandoffStatus,
  fetchRouteAuditLog,
  fetchRouteDetail,
  fetchRoutes,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  AuditLogEntry,
  HandoffResponse,
  HandoffStatusResponse,
  RouteDetailResponse,
  RouteSummary,
} from "@/types/api";

export function HandoffModuleView() {
  const { activeRole, hasRole } = useRole();
  const searchParams = useSearchParams();
  const queryRouteId = searchParams.get("ruta");
  const canSendHandoff = hasRole("direccion_comite");

  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RouteDetailResponse | null>(null);
  const [handoffStatus, setHandoffStatus] = useState<HandoffStatusResponse | null>(null);
  const [latestAudit, setLatestAudit] = useState<AuditLogEntry | null>(null);
  const [sentResult, setSentResult] = useState<HandoffResponse | null>(null);

  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRoutes = useCallback(async () => {
    try {
      const list = await fetchRoutes(activeRole);
      setRoutes(list);
      setSelectedRouteId((prev) => {
        if (queryRouteId && list.some((r) => r.id_ruta === queryRouteId)) return queryRouteId;
        if (prev && list.some((r) => r.id_ruta === prev)) return prev;
        const aprobada = list.find((r) => r.estatus_flujo === "Aprobada");
        return aprobada?.id_ruta ?? list[0]?.id_ruta ?? null;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Error cargando rutas.");
    }
  }, [activeRole, queryRouteId]);

  useEffect(() => {
    loadRoutes();
  }, [loadRoutes]);

  const loadSelected = useCallback(
    async (idRuta: string) => {
      setError(null);
      try {
        const [det, st, logs] = await Promise.all([
          fetchRouteDetail(idRuta, activeRole),
          fetchHandoffStatus(idRuta, activeRole),
          fetchRouteAuditLog(idRuta, activeRole),
        ]);
        setDetail(det);
        setHandoffStatus(st);
        setLatestAudit(logs[0] ?? null);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Error consultando estado RN-06."
        );
      }
    },
    [activeRole]
  );

  useEffect(() => {
    if (selectedRouteId) {
      setSentResult(null);
      loadSelected(selectedRouteId);
    }
  }, [selectedRouteId, loadSelected]);

  const handleSendHandoff = async () => {
    if (!selectedRouteId || !canSendHandoff || !handoffStatus?.eligible) return;
    setSending(true);
    setError(null);
    try {
      const res = await executeHandoffToTraxi(selectedRouteId, activeRole);
      setSentResult(res);
      setLatestAudit(res.audit_entry);
      void loadRoutes();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Bloqueo RN-06: no se pudo enviar el Handoff hacia TRAXI."
      );
    } finally {
      setSending(false);
    }
  };

  const activePayload = sentResult?.payload ?? handoffStatus?.preview_payload ?? null;
  const jsonText = activePayload ? JSON.stringify(activePayload, null, 2) : "";

  const handleCopyJson = async () => {
    if (!jsonText) return;
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadJson = () => {
    if (!jsonText || !activePayload) return;
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activePayload.folio_pre_route}_handoff_traxi.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Screen-only Controls */}
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-traxion-ink">
              Handoff Digital TRAXI y Ficha PDF
            </h2>
            <p className="mt-0.5 text-xs text-traxion-muted">
              Candado de integración RN-06 hacia Traxi Business / Traxi Audit, visor OpenAPI y ficha técnica imprimible
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={!detail}
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Exportar / Imprimir Ficha PDF
          </Button>
        </div>

        {/* Route Selector Pills */}
        <div className="flex flex-wrap gap-2">
          {routes.map((r) => {
            const active = r.id_ruta === selectedRouteId;
            return (
              <button
                key={r.id_ruta}
                type="button"
                onClick={() => setSelectedRouteId(r.id_ruta)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-all",
                  active
                    ? "border-[#0088FF]/40 bg-[#E8F4FF]/95 text-[#005BB5] shadow-glass-sm"
                    : "border-white/80 bg-white/70 text-traxion-ink hover:bg-white"
                )}
              >
                {r.estatus_flujo === "Aprobada" && !r.tiene_veto_activo ? (
                  <LockOpen className="h-3.5 w-3.5 text-[#007A52]" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{r.nombre}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
            {error}
          </div>
        )}

        {/* Confirmation Receipt from TRAXI Mock */}
        {sentResult && (
          <Card className="border-emerald-300 bg-emerald-50">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs text-emerald-950">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-traxion-emerald" />
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold">
                    Handoff Certificado Recibido por Traxi Business &amp; Traxi Audit
                  </p>
                  <p>{sentResult.receipt.mensaje}</p>
                  <p className="font-mono text-[11px]">
                    Folio Confirmación: <strong>{sentResult.receipt.folio_confirmacion}</strong> ·
                    Destinos: {sentResult.receipt.destinos.join(" + ")} ·{" "}
                    {new Date(sentResult.receipt.timestamp_recepcion).toLocaleString("es-MX")}
                  </p>
                </div>
              </div>
              <Badge variant="success">Bitácora RN-03 Actualizada</Badge>
            </CardContent>
          </Card>
        )}

        {/* RN-06 Lock Gate + OpenAPI Payload Preview */}
        {handoffStatus && (
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Candado de Integración RN-06</CardTitle>
                  <FlowStatusBadge status={handoffStatus.estatus_flujo} />
                </div>
                <CardDescription>
                  Requiere simultáneamente: Triángulo Verde sin vetos, Dictamen Aprobada (&lt;90d) y Unidad validada RN-02
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {handoffStatus.eligible ? (
                  <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                    <div className="flex items-center gap-2 font-bold">
                      <LockOpen className="h-5 w-5 text-traxion-emerald" />
                      <span>CANDADO DESBLOQUEADO — Listo para TRAXI</span>
                    </div>
                    <p>
                      Vigencia restante:{" "}
                      <strong className="font-mono">
                        {handoffStatus.dias_vigencia_restantes ?? 90} días naturales
                      </strong>
                      . Todos los requisitos de seguridad, institución y flota están certificados.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4 text-red-950">
                    <div className="flex items-center gap-2 font-bold">
                      <XCircle className="h-5 w-5 text-red-700" />
                      <span>HANDOFF INHABILITADO (RN-06)</span>
                    </div>
                    <ul className="space-y-1 text-[11px]">
                      {handoffStatus.bloqueantes.map((b, i) => (
                        <li key={i}>• {b}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {!canSendHandoff && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Solo <strong>Dirección / Comité Aprobador</strong> puede autorizar el envío a TRAXI (rol actual:{" "}
                      <strong className="font-mono">{activeRole}</strong>).
                    </span>
                  </div>
                )}

                <Button
                  className="w-full"
                  disabled={!handoffStatus.eligible || !canSendHandoff || sending}
                  onClick={handleSendHandoff}
                >
                  <Send className="h-4 w-4" />
                  {sending
                    ? "Transmitiendo a TRAXI..."
                    : "Emitir Handoff Digital a TRAXI"}
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Payload JSON OpenAPI / GeoJSON</CardTitle>
                  <CardDescription>
                    Contrato validado contra <code className="font-mono">traxi_handoff.schema.json</code>
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!jsonText}
                    onClick={handleCopyJson}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copiado" : "Copiar JSON"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!jsonText}
                    onClick={handleDownloadJson}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descargar .json
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {jsonText ? (
                  <pre className="max-h-80 overflow-auto rounded-2xl bg-[#1D1D1F] p-4 font-mono text-[11px] leading-relaxed text-[#6EE7B7]">
                    {jsonText}
                  </pre>
                ) : (
                  <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-slate-300/80 text-xs text-traxion-muted">
                    El payload JSON certificado se genera cuando el expediente supera los 3 candados RN-06.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Printable Technical Sheet (Visible on Screen & Print PDF) */}
      {detail && (
        <ExecutiveTechnicalSheet
          detail={detail}
          handoffStatus={handoffStatus}
          latestAudit={latestAudit}
          folioConfirmacion={
            sentResult?.receipt.folio_confirmacion ?? latestAudit?.folio_handoff_traxi
          }
        />
      )}
    </div>
  );
}
