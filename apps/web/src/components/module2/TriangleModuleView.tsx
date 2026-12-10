"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  FileCheck,
  RefreshCw,
  Save,
  ShieldAlert,
  Sliders,
  Wifi,
  WifiOff,
} from "lucide-react";

import { EvidenceRepository } from "@/components/module2/EvidenceRepository";
import { TriangleRadarChart } from "@/components/module2/TriangleRadarChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { FlowStatusBadge, SemaphoreBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import {
  ApiError,
  evaluateTriangle,
  fetchRouteDetail,
  fetchRoutes,
  updateInstitutionalAgreement,
  updateSecurityChecklist,
} from "@/lib/api";
import {
  getFieldDraft,
  listPendingDrafts,
  removeFieldDraft,
  saveFieldDraft,
  type FieldDraft,
} from "@/lib/offline-drafts";
import { cn } from "@/lib/utils";
import type {
  ChecklistSeguridadPayload,
  ConvenioInstitucionalPayload,
  EntidadEducativa,
  EstatusConvenio,
  EstatusPermiso,
  NivelAlerta,
  RouteDetailResponse,
  RouteSummary,
  TriangleEvaluationResponse,
} from "@/types/api";

type PillarTab = "seguridad" | "institucional" | "evidencias";

const DEFAULT_CHECKLIST: ChecklistSeguridadPayload = {
  nivel_alerta_estatal: "Bajo",
  tiene_patio_nocturno: false,
  tiene_muros_perimetrales: false,
  tiene_iluminacion: false,
  tiene_camaras_perimetrales: false,
  vigilancia_confirmada: false,
  apropiacion_comunitaria_score: 60,
  evidencia_urls: [],
};

const DEFAULT_CONVENIO: ConvenioInstitucionalPayload = {
  entidad_educativa: "INEA",
  estatus_convenio_educativo: "Pendiente",
  permiso_municipal_estatus: "Pendiente",
  aliados_locales_vinculados: [],
  fecha_vigencia: null,
  documento_url: null,
};

export function TriangleModuleView() {
  const { activeRole, currentUser, hasRole } = useRole();
  const searchParams = useSearchParams();
  const queryRouteId = searchParams.get("ruta");

  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RouteDetailResponse | null>(null);
  const [latestEval, setLatestEval] = useState<TriangleEvaluationResponse | null>(null);

  const [pillarTab, setPillarTab] = useState<PillarTab>("seguridad");
  const [checklist, setChecklist] = useState<ChecklistSeguridadPayload>(DEFAULT_CHECKLIST);
  const [convenio, setConvenio] = useState<ConvenioInstitucionalPayload>(DEFAULT_CONVENIO);
  const [newAllyName, setNewAllyName] = useState("");
  const [newAllyContact, setNewAllyContact] = useState("");

  // Pesos configurables del Triangulo
  const [wSeg, setWSeg] = useState(35);
  const [wSop, setWSop] = useState(30);
  const [wInst, setWInst] = useState(25);
  const [wExt, setWExt] = useState(10);
  const [factoresExternos, setFactoresExternos] = useState(78);
  const [conectividad, setConectividad] = useState(true);
  const [energia, setEnergia] = useState(true);

  // Offline-first state
  const [browserOnline, setBrowserOnline] = useState(true);
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [activeDraft, setActiveDraft] = useState<FieldDraft | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err" | "warn"; text: string } | null>(
    null
  );

  const effectiveOnline = browserOnline && !simulateOffline;
  const canEditSecurity = hasRole("responsable_seguridad", "direccion_comite");
  const canEditInstitutional = hasRole("enlace_institucional", "direccion_comite");
  const canEvaluate = hasRole(
    "planeador_rutas",
    "responsable_seguridad",
    "enlace_institucional",
    "direccion_comite"
  );

  const refreshPendingCount = useCallback(async () => {
    const pending = await listPendingDrafts();
    setPendingCount(pending.length);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setBrowserOnline(window.navigator.onLine);
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    refreshPendingCount();
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshPendingCount]);

  const loadRoutes = useCallback(async () => {
    try {
      const list = await fetchRoutes(activeRole);
      setRoutes(list);
      setSelectedRouteId((prev) => {
        if (queryRouteId && list.some((r) => r.id_ruta === queryRouteId)) return queryRouteId;
        if (prev && list.some((r) => r.id_ruta === prev)) return prev;
        return list[0]?.id_ruta ?? null;
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof ApiError ? err.message : "Error cargando rutas.",
      });
    }
  }, [activeRole, queryRouteId]);

  useEffect(() => {
    loadRoutes();
  }, [loadRoutes]);

  const loadRouteDetail = useCallback(
    async (idRuta: string) => {
      try {
        const res = await fetchRouteDetail(idRuta, activeRole);
        setDetail(res);
        setLatestEval(res.evaluacion_triangulo);

        const cfg = res.evaluacion_triangulo?.pesos_config;
        if (cfg && typeof cfg.seguridad === "number") {
          setWSeg(Math.round(cfg.seguridad * 100));
          setWSop(Math.round((cfg.soporte_tecnico ?? 0.3) * 100));
          setWInst(Math.round((cfg.institucional ?? 0.25) * 100));
          setWExt(Math.round((cfg.factores_externos ?? 0.1) * 100));
        }
        if (res.evaluacion_triangulo?.score_factores_externos !== undefined) {
          setFactoresExternos(Math.round(res.evaluacion_triangulo.score_factores_externos));
        }

        const draft = await getFieldDraft(idRuta);
        setActiveDraft(draft);

        if (draft?.checklist) setChecklist(draft.checklist);
        else setChecklist(res.checklist_seguridad ?? DEFAULT_CHECKLIST);

        if (draft?.convenio) setConvenio(draft.convenio);
        else setConvenio(res.convenio_institucional ?? DEFAULT_CONVENIO);
      } catch (err) {
        setFeedback({
          kind: "err",
          text: err instanceof ApiError ? err.message : "Error cargando expediente.",
        });
      }
    },
    [activeRole]
  );

  useEffect(() => {
    if (selectedRouteId) {
      setFeedback(null);
      loadRouteDetail(selectedRouteId);
    }
  }, [selectedRouteId, loadRouteDetail]);

  const weightSum = wSeg + wSop + wInst + wExt;
  const projectedScore = latestEval
    ? Number(
        (
          (latestEval.score_seguridad * wSeg +
            latestEval.score_soporte_tecnico * wSop +
            latestEval.score_institucional * wInst +
            factoresExternos * wExt) /
          100
        ).toFixed(1)
      )
    : null;

  const handleSaveSecurity = async () => {
    if (!selectedRouteId || !detail) return;
    setSaving(true);
    setFeedback(null);

    if (!effectiveOnline) {
      const draft: FieldDraft = {
        id_ruta: selectedRouteId,
        route_name: detail.ruta.nombre,
        updated_at: new Date().toISOString(),
        saved_by: currentUser.nombre_completo,
        checklist,
        convenio: activeDraft?.convenio ?? convenio,
        pending_sync: true,
      };
      await saveFieldDraft(draft);
      setActiveDraft(draft);
      await refreshPendingCount();
      setSaving(false);
      setFeedback({
        kind: "warn",
        text: "Sin conexión: borrador de Seguridad guardado en IndexedDB local. Sincroniza al recuperar señal.",
      });
      return;
    }

    try {
      const evalRes = await updateSecurityChecklist(selectedRouteId, checklist, activeRole);
      setLatestEval(evalRes);
      setRoutes((prev) =>
        prev.map((r) =>
          r.id_ruta === selectedRouteId
            ? {
                ...r,
                puntaje_global: evalRes.puntaje_global,
                semaforo: evalRes.semaforo,
                tiene_veto_activo: evalRes.tiene_veto_activo,
                estatus_flujo: evalRes.estatus_flujo_actual ?? r.estatus_flujo,
              }
            : r
        )
      );
      setDetail((prev) =>
        prev && prev.ruta.id_ruta === selectedRouteId
          ? {
              ...prev,
              checklist_seguridad: checklist,
              evaluacion_triangulo: evalRes,
              ruta: {
                ...prev.ruta,
                puntaje_global: evalRes.puntaje_global,
                semaforo: evalRes.semaforo,
                tiene_veto_activo: evalRes.tiene_veto_activo,
                estatus_flujo: evalRes.estatus_flujo_actual ?? prev.ruta.estatus_flujo,
              },
            }
          : prev
      );
      await removeFieldDraft(selectedRouteId);
      setActiveDraft(null);
      void refreshPendingCount();
      void loadRoutes();
      void loadRouteDetail(selectedRouteId);
      setFeedback({
        kind: evalRes.tiene_veto_activo ? "warn" : "ok",
        text: evalRes.tiene_veto_activo
          ? `Seguridad guardada. RN-01 activó veto (${evalRes.detalle_veto.length} bloqueante).`
          : `Checklist de seguridad guardado y Triángulo recalculado (${evalRes.puntaje_global.toFixed(1)}/100).`,
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof ApiError ? err.message : "Error guardando seguridad.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInstitutional = async () => {
    if (!selectedRouteId || !detail) return;
    setSaving(true);
    setFeedback(null);

    if (!effectiveOnline) {
      const draft: FieldDraft = {
        id_ruta: selectedRouteId,
        route_name: detail.ruta.nombre,
        updated_at: new Date().toISOString(),
        saved_by: currentUser.nombre_completo,
        checklist: activeDraft?.checklist ?? checklist,
        convenio,
        pending_sync: true,
      };
      await saveFieldDraft(draft);
      setActiveDraft(draft);
      await refreshPendingCount();
      setSaving(false);
      setFeedback({
        kind: "warn",
        text: "Sin conexión: borrador Institucional guardado en IndexedDB local.",
      });
      return;
    }

    try {
      const evalRes = await updateInstitutionalAgreement(selectedRouteId, convenio, activeRole);
      setLatestEval(evalRes);
      setRoutes((prev) =>
        prev.map((r) =>
          r.id_ruta === selectedRouteId
            ? {
                ...r,
                puntaje_global: evalRes.puntaje_global,
                semaforo: evalRes.semaforo,
                tiene_veto_activo: evalRes.tiene_veto_activo,
                estatus_flujo: evalRes.estatus_flujo_actual ?? r.estatus_flujo,
              }
            : r
        )
      );
      setDetail((prev) =>
        prev && prev.ruta.id_ruta === selectedRouteId
          ? {
              ...prev,
              convenio_institucional: convenio,
              evaluacion_triangulo: evalRes,
              ruta: {
                ...prev.ruta,
                puntaje_global: evalRes.puntaje_global,
                semaforo: evalRes.semaforo,
                tiene_veto_activo: evalRes.tiene_veto_activo,
                estatus_flujo: evalRes.estatus_flujo_actual ?? prev.ruta.estatus_flujo,
              },
            }
          : prev
      );
      await removeFieldDraft(selectedRouteId);
      setActiveDraft(null);
      void refreshPendingCount();
      void loadRoutes();
      void loadRouteDetail(selectedRouteId);
      setFeedback({
        kind: evalRes.tiene_veto_activo ? "warn" : "ok",
        text: `Convenio institucional actualizado (${evalRes.semaforo} · ${evalRes.puntaje_global.toFixed(1)}/100).`,
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof ApiError ? err.message : "Error guardando convenio.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncDraft = async () => {
    if (!selectedRouteId || !activeDraft || !effectiveOnline) return;
    setSaving(true);
    setFeedback(null);
    try {
      let lastEval: TriangleEvaluationResponse | null = null;
      if (activeDraft.checklist && canEditSecurity) {
        lastEval = await updateSecurityChecklist(
          selectedRouteId,
          activeDraft.checklist,
          activeRole
        );
      }
      if (activeDraft.convenio && canEditInstitutional) {
        lastEval = await updateInstitutionalAgreement(
          selectedRouteId,
          activeDraft.convenio,
          activeRole
        );
      }
      if (!lastEval) {
        setFeedback({
          kind: "err",
          text: "Cambia al rol Responsable de Seguridad, Enlace Institucional o Dirección para sincronizar este borrador.",
        });
        setSaving(false);
        return;
      }
      if (lastEval) {
        setLatestEval(lastEval);
        setRoutes((prev) =>
          prev.map((r) =>
            r.id_ruta === selectedRouteId
              ? {
                  ...r,
                  puntaje_global: lastEval.puntaje_global,
                  semaforo: lastEval.semaforo,
                  tiene_veto_activo: lastEval.tiene_veto_activo,
                  estatus_flujo: lastEval.estatus_flujo_actual ?? r.estatus_flujo,
                }
              : r
          )
        );
      }
      await removeFieldDraft(selectedRouteId);
      setActiveDraft(null);
      void refreshPendingCount();
      void loadRoutes();
      void loadRouteDetail(selectedRouteId);
      setFeedback({
        kind: "ok",
        text: "Borrador de campo sincronizado exitosamente con el servidor.",
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof ApiError ? err.message : "Error al sincronizar borrador.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRecalculateTriangle = async () => {
    if (!selectedRouteId || weightSum !== 100) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await evaluateTriangle(
        selectedRouteId,
        {
          pesos: {
            seguridad: Number((wSeg / 100).toFixed(2)),
            soporte_tecnico: Number((wSop / 100).toFixed(2)),
            institucional: Number((wInst / 100).toFixed(2)),
            factores_externos: Number((wExt / 100).toFixed(2)),
          },
          score_factores_externos: factoresExternos,
          conectividad_satelital_disponible: conectividad,
          energia_respaldo_disponible: energia,
        },
        activeRole
      );
      setLatestEval(res);
      setRoutes((prev) =>
        prev.map((r) =>
          r.id_ruta === selectedRouteId
            ? {
                ...r,
                puntaje_global: res.puntaje_global,
                semaforo: res.semaforo,
                tiene_veto_activo: res.tiene_veto_activo,
                estatus_flujo: res.estatus_flujo_actual ?? r.estatus_flujo,
              }
            : r
        )
      );
      void loadRoutes();
      setFeedback({
        kind: res.tiene_veto_activo ? "warn" : "ok",
        text: `Triángulo evaluado: ${res.puntaje_global.toFixed(1)}/100 · Semáforo ${res.semaforo}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "err",
        text: err instanceof ApiError ? err.message : "Error al evaluar el Triángulo.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Toolbar + Route Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
                <span>{r.nombre}</span>
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    r.tiene_veto_activo || r.semaforo === "Rojo"
                      ? "bg-[#FF3B30]"
                      : r.semaforo === "Amarillo"
                        ? "bg-[#FF9F0A]"
                        : "bg-[#00C47E]"
                  )}
                />
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-md",
              effectiveOnline
                ? "border-emerald-200/80 bg-[#E6FAF2]/85 text-[#006B47]"
                : "border-amber-200/80 bg-[#FFF7E6]/90 text-[#9A5B00]"
            )}
          >
            {effectiveOnline ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span>{effectiveOnline ? "En línea" : "Modo Offline (IndexedDB)"}</span>
          </div>

          <Button
            size="sm"
            variant={simulateOffline ? "danger" : "outline"}
            onClick={() => setSimulateOffline((v) => !v)}
          >
            <CloudOff className="h-3.5 w-3.5" />
            {simulateOffline ? "Restaurar Conexión" : "Simular Offline"}
          </Button>

          {pendingCount > 0 && (
            <Badge variant="warning">
              {pendingCount} pendiente(s)
            </Badge>
          )}
        </div>
      </div>

      {/* Pending Draft Sync Banner */}
      {activeDraft && activeDraft.pending_sync && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div>
            <p className="font-semibold">
              Borrador offline detectado para {activeDraft.route_name}
            </p>
            <p className="text-[11px] text-amber-800">
              Guardado localmente por {activeDraft.saved_by} el{" "}
              {new Date(activeDraft.updated_at).toLocaleString("es-MX")}.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (selectedRouteId) {
                  await removeFieldDraft(selectedRouteId);
                  setActiveDraft(null);
                  await refreshPendingCount();
                  await loadRouteDetail(selectedRouteId);
                }
              }}
            >
              Descartar Borrador
            </Button>
            <Button
              size="sm"
              disabled={!effectiveOnline || saving}
              onClick={handleSyncDraft}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sincronizar Ahora
            </Button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.kind === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-900"
          )}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {detail && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Evaluation Summary */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FlowStatusBadge status={detail.ruta.estatus_flujo} />
                  <SemaphoreBadge
                    semaforo={latestEval?.semaforo ?? detail.ruta.semaforo}
                    hasVeto={latestEval?.tiene_veto_activo ?? detail.ruta.tiene_veto_activo}
                  />
                </div>
                <div className="flex items-baseline justify-between pt-2">
                  <CardTitle className="text-lg">{detail.ruta.nombre}</CardTitle>
                  <span className="font-display text-2xl font-bold tabular-nums text-traxion-navy">
                    {(latestEval?.puntaje_global ?? detail.ruta.puntaje_global ?? 0).toFixed(1)}
                    <span className="text-xs font-normal text-traxion-muted">/100</span>
                  </span>
                </div>
                <CardDescription>
                  Soporte mecánico más cercano:{" "}
                  <strong className="font-mono">
                    {detail.ruta.distancia_soporte_mecanico_km !== null
                      ? `${detail.ruta.distancia_soporte_mecanico_km.toFixed(2)} km`
                      : "N/D"}
                  </strong>
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* RN-01 Veto Alert + Unlock Simulator Guide */}
                {latestEval?.tiene_veto_activo && latestEval.detalle_veto.length > 0 && (
                  <div className="space-y-2 rounded-2xl border border-red-200/80 bg-[#FEECEF]/90 p-3.5 text-xs text-[#991B1B]">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-4 w-4 text-[#E12D39]" />
                      VETO AUTOMÁTICO RN-01 ACTIVO (No Viable)
                    </p>
                    {latestEval.detalle_veto.map((veto, i) => (
                      <p key={i} className="text-[11px] leading-relaxed">
                        • <strong>{veto.bloqueante}:</strong> {veto.mensaje}
                      </p>
                    ))}
                    <div className="rounded-xl border border-white/80 bg-white/75 p-2.5 text-[11px] text-traxion-ink">
                      <p className="font-semibold text-[#0062CC]">
                        Cómo desbloquear a Semáforo Verde:
                      </p>
                      <ul className="mt-1 space-y-0.5 text-traxion-muted">
                        {latestEval.detalle_veto.some((v) => v.bloqueante.includes("SEGURIDAD")) && (
                          <li>→ En Pilar 1, habilita Patio nocturno + Muros + Iluminación.</li>
                        )}
                        {latestEval.detalle_veto.some(
                          (v) => v.bloqueante.includes("PERMISO") || v.bloqueante.includes("CONVENIO")
                        ) && (
                          <li>→ En Pilar 3, marca Convenio Firmado y Permiso Municipal Aprobado.</li>
                        )}
                        {latestEval.detalle_veto.some((v) => v.bloqueante.includes("SOPORTE")) && (
                          <li>→ Vincula una Base TRAXION o Taller dentro del radio de cobertura.</li>
                        )}
                      </ul>
                    </div>
                  </div>
                )}

                {/* RN-05 Dynamic Alerts */}
                {latestEval?.alertas_tecnicas && latestEval.alertas_tecnicas.length > 0 && (
                  <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                    {latestEval.alertas_tecnicas.map((alerta, i) => (
                      <p key={i} className="text-[11px]">
                        • {alerta}
                      </p>
                    ))}
                  </div>
                )}

                {/* Radar Chart */}
                <TriangleRadarChart
                  seguridad={latestEval?.score_seguridad ?? 0}
                  soporteTecnico={latestEval?.score_soporte_tecnico ?? 0}
                  institucional={latestEval?.score_institucional ?? 0}
                  factoresExternos={latestEval?.score_factores_externos ?? 0}
                  hasVeto={Boolean(latestEval?.tiene_veto_activo)}
                />

                {/* Subscores */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-[11px] text-traxion-muted">Seguridad</span>
                    <p className="font-mono font-bold text-traxion-navy">
                      {(latestEval?.score_seguridad ?? 0).toFixed(1)} / 100
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-[11px] text-traxion-muted">Soporte Técnico</span>
                    <p className="font-mono font-bold text-traxion-navy">
                      {(latestEval?.score_soporte_tecnico ?? 0).toFixed(1)} / 100
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-[11px] text-traxion-muted">Institucional</span>
                    <p className="font-mono font-bold text-traxion-navy">
                      {(latestEval?.score_institucional ?? 0).toFixed(1)} / 100
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-[11px] text-traxion-muted">Fact. Externos</span>
                    <p className="font-mono font-bold text-traxion-navy">
                      {(latestEval?.score_factores_externos ?? 0).toFixed(1)} / 100
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Configurable Weights */}
          <Card className="flex h-full flex-col lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-traxion-emerald" />
                  <CardTitle>Pesos Configurables y Recálculo</CardTitle>
                </div>
                <Badge variant={weightSum === 100 ? "success" : "danger"}>
                  Suma: {weightSum}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-4 text-xs">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div>
                  <Label htmlFor="w-seg">Seguridad (%)</Label>
                  <Input
                    id="w-seg"
                    type="number"
                    min={0}
                    max={100}
                    value={wSeg}
                    onChange={(e) => setWSeg(Number(e.target.value))}
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="w-sop">Soporte Técnico (%)</Label>
                  <Input
                    id="w-sop"
                    type="number"
                    min={0}
                    max={100}
                    value={wSop}
                    onChange={(e) => setWSop(Number(e.target.value))}
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="w-inst">Institucional (%)</Label>
                  <Input
                    id="w-inst"
                    type="number"
                    min={0}
                    max={100}
                    value={wInst}
                    onChange={(e) => setWInst(Number(e.target.value))}
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="w-ext">Fact. Externos (%)</Label>
                  <Input
                    id="w-ext"
                    type="number"
                    min={0}
                    max={100}
                    value={wExt}
                    onChange={(e) => setWExt(Number(e.target.value))}
                    className="font-mono"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="ext-score">
                  Score Factores Externos (clima, orografía): {factoresExternos}/100
                </Label>
                <input
                  id="ext-score"
                  type="range"
                  min={0}
                  max={100}
                  value={factoresExternos}
                  onChange={(e) => setFactoresExternos(Number(e.target.value))}
                  className="w-full accent-traxion-emerald"
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={conectividad}
                    onChange={(e) => setConectividad(e.target.checked)}
                    className="accent-traxion-emerald"
                  />
                  Conectividad satelital viable
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={energia}
                    onChange={(e) => setEnergia(e.target.checked)}
                    className="accent-traxion-emerald"
                  />
                  Energía / planta de respaldo
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-traxion-muted">
                  {projectedScore !== null && (
                    <>
                      Proyección ponderada en vivo:{" "}
                      <strong className="font-mono text-traxion-ink">{projectedScore}/100</strong>
                      {latestEval?.tiene_veto_activo && " (bloqueada en Rojo por veto RN-01)"}
                    </>
                  )}
                </span>
                <Button
                  className="w-full sm:w-auto"
                  disabled={!canEvaluate || weightSum !== 100 || saving || !effectiveOnline}
                  onClick={handleRecalculateTriangle}
                >
                  <RefreshCw className="h-4 w-4" />
                  Recalcular Triángulo (RN-01)
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Pillar Forms & Evidences */}
          <div className="space-y-4 lg:col-span-12">
            <div role="tablist" className="glass-segmented inline-flex flex-wrap rounded-full p-1">
              <button
                type="button"
                role="tab"
                aria-selected={pillarTab === "seguridad"}
                onClick={() => setPillarTab("seguridad")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  pillarTab === "seguridad"
                    ? "glass-segmented-active font-semibold text-[#0062CC]"
                    : "text-traxion-muted hover:text-traxion-ink"
                )}
              >
                Pilar 1 · Seguridad
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pillarTab === "institucional"}
                onClick={() => setPillarTab("institucional")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  pillarTab === "institucional"
                    ? "glass-segmented-active font-semibold text-[#0062CC]"
                    : "text-traxion-muted hover:text-traxion-ink"
                )}
              >
                Pilar 3 · Institucional
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pillarTab === "evidencias"}
                onClick={() => setPillarTab("evidencias")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  pillarTab === "evidencias"
                    ? "glass-segmented-active font-semibold text-[#0062CC]"
                    : "text-traxion-muted hover:text-traxion-ink"
                )}
              >
                Evidencias ({checklist.evidencia_urls.length})
              </button>
            </div>

            {pillarTab === "seguridad" && (
              <Card>
                <CardHeader>
                  <CardTitle>Checklist de Seguridad Territorial y Patio Nocturno</CardTitle>
                  <CardDescription>
                    Si la alerta estatal es &ldquo;Alto&rdquo; sin patio seguro con muros e iluminación, RN-01 veta automáticamente la ruta.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  {!canEditSecurity && effectiveOnline && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      Rol actual (<strong className="font-mono">{activeRole}</strong>): cambia a{" "}
                      <strong>Responsable de Seguridad</strong> o <strong>Dirección</strong> para guardar cambios en servidor (en Modo Offline puedes guardar borrador local).
                    </div>
                  )}

                  <div>
                    <Label htmlFor="alerta-estatal">Nivel de Alerta Estatal / Territorial</Label>
                    <Select
                      id="alerta-estatal"
                      value={checklist.nivel_alerta_estatal}
                      onChange={(e) =>
                        setChecklist((c) => ({
                          ...c,
                          nivel_alerta_estatal: e.target.value as NivelAlerta,
                        }))
                      }
                    >
                      <option value="Bajo">Bajo</option>
                      <option value="Medio">Medio</option>
                      <option value="Alto">Alto (Exige patio perimetral seguro — RN-01)</option>
                    </Select>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        ["tiene_patio_nocturno", "Patio de resguardo nocturno confirmado"],
                        ["tiene_muros_perimetrales", "Muros / barda perimetral cerrada"],
                        ["tiene_iluminacion", "Iluminación nocturna operativa"],
                        ["tiene_camaras_perimetrales", "Cámaras CCTV perimetrales"],
                        ["vigilancia_confirmada", "Vigilancia física / velador 24/7"],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="flex items-center gap-2.5 rounded-lg border border-traxion-border p-3 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={checklist[field]}
                          onChange={(e) =>
                            setChecklist((c) => ({ ...c, [field]: e.target.checked }))
                          }
                          className="h-4 w-4 accent-traxion-emerald"
                        />
                        <span className="font-medium text-traxion-ink">{label}</span>
                      </label>
                    ))}
                  </div>

                  <div>
                    <Label htmlFor="apropiacion">
                      Apropiación Comunitaria ({checklist.apropiacion_comunitaria_score}/100)
                    </Label>
                    <input
                      id="apropiacion"
                      type="range"
                      min={0}
                      max={100}
                      value={checklist.apropiacion_comunitaria_score}
                      onChange={(e) =>
                        setChecklist((c) => ({
                          ...c,
                          apropiacion_comunitaria_score: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-traxion-emerald"
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button
                      disabled={saving || (effectiveOnline && !canEditSecurity)}
                      onClick={handleSaveSecurity}
                    >
                      <Save className="h-4 w-4" />
                      {effectiveOnline
                        ? "Guardar Checklist y Recalcular (RN-05)"
                        : "Guardar Borrador Offline"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {pillarTab === "institucional" && (
              <Card>
                <CardHeader>
                  <CardTitle>Convenios INEA / INAEBA y Permisos Municipales</CardTitle>
                  <CardDescription>
                    Las rutas educativas requieren convenio &ldquo;Firmado&rdquo; y permiso municipal &ldquo;Aprobado&rdquo; (RN-01).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  {!canEditInstitutional && effectiveOnline && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      Rol actual (<strong className="font-mono">{activeRole}</strong>): cambia a{" "}
                      <strong>Enlace Institucional</strong> o <strong>Dirección</strong> para editar convenios en servidor.
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="entidad-edu">Entidad Educativa</Label>
                      <Select
                        id="entidad-edu"
                        value={convenio.entidad_educativa}
                        onChange={(e) =>
                          setConvenio((c) => ({
                            ...c,
                            entidad_educativa: e.target.value as EntidadEducativa,
                          }))
                        }
                      >
                        <option value="INEA">INEA (Federal)</option>
                        <option value="INAEBA">INAEBA (Guanajuato)</option>
                        <option value="Otro">Otro / Corporativo</option>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="est-conv">Estatus Convenio Educativo</Label>
                      <Select
                        id="est-conv"
                        value={convenio.estatus_convenio_educativo}
                        onChange={(e) =>
                          setConvenio((c) => ({
                            ...c,
                            estatus_convenio_educativo: e.target.value as EstatusConvenio,
                          }))
                        }
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="En Tramite">En Trámite</option>
                        <option value="Firmado">Firmado</option>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="perm-mun">Permiso Municipal de Estacionamiento</Label>
                      <Select
                        id="perm-mun"
                        value={convenio.permiso_municipal_estatus}
                        onChange={(e) =>
                          setConvenio((c) => ({
                            ...c,
                            permiso_municipal_estatus: e.target.value as EstatusPermiso,
                          }))
                        }
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="En Tramite">En Trámite</option>
                        <option value="Aprobado">Aprobado</option>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="vig-conv">Fecha de Vigencia</Label>
                      <Input
                        id="vig-conv"
                        type="date"
                        value={convenio.fecha_vigencia ?? ""}
                        onChange={(e) =>
                          setConvenio((c) => ({
                            ...c,
                            fecha_vigencia: e.target.value || null,
                          }))
                        }
                      />
                    </div>
                  </div>

                  {/* Aliados locales vinculados */}
                  <div className="space-y-2 rounded-lg border border-traxion-border bg-slate-50 p-3">
                    <p className="font-semibold text-traxion-navy">
                      Aliados Locales / Autoridades Vinculadas ({convenio.aliados_locales_vinculados.length})
                    </p>
                    {convenio.aliados_locales_vinculados.map((a, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded bg-white px-2.5 py-1.5"
                      >
                        <span>
                          <strong>{a.nombre}</strong> · {a.contacto}
                        </span>
                        <button
                          type="button"
                          className="text-red-600 hover:underline"
                          onClick={() =>
                            setConvenio((c) => ({
                              ...c,
                              aliados_locales_vinculados: c.aliados_locales_vinculados.filter(
                                (_, i) => i !== idx
                              ),
                            }))
                          }
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Input
                        placeholder="Nombre autoridad / comité"
                        value={newAllyName}
                        onChange={(e) => setNewAllyName(e.target.value)}
                        className="flex-1"
                      />
                      <Input
                        placeholder="Contacto (correo / tel)"
                        value={newAllyContact}
                        onChange={(e) => setNewAllyContact(e.target.value)}
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!newAllyName.trim()) return;
                          setConvenio((c) => ({
                            ...c,
                            aliados_locales_vinculados: [
                              ...c.aliados_locales_vinculados,
                              { nombre: newAllyName.trim(), contacto: newAllyContact.trim() },
                            ],
                          }));
                          setNewAllyName("");
                          setNewAllyContact("");
                        }}
                      >
                        Agregar
                      </Button>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      disabled={saving || (effectiveOnline && !canEditInstitutional)}
                      onClick={handleSaveInstitutional}
                    >
                      <FileCheck className="h-4 w-4" />
                      {effectiveOnline
                        ? "Guardar Convenio y Recalcular"
                        : "Guardar Borrador Offline"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {pillarTab === "evidencias" && (
              <Card>
                <CardHeader>
                  <CardTitle>Evidencias Documentales por Pilar</CardTitle>
                  <CardDescription>
                    Resguardo en Supabase Storage (<code className="font-mono">evidencias-traxi</code>) o enlaces validados
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <EvidenceRepository
                    routeId={detail.ruta.id_ruta}
                    routeName={detail.ruta.nombre}
                    securityUrls={checklist.evidencia_urls}
                    institutionalDocUrl={convenio.documento_url}
                    authorLabel={currentUser.nombre_completo}
                    canEditSecurity={canEditSecurity || !effectiveOnline}
                    canEditInstitutional={canEditInstitutional || !effectiveOnline}
                    onAddSecurityUrl={(url) =>
                      setChecklist((c) => ({
                        ...c,
                        evidencia_urls: [...c.evidencia_urls, url],
                      }))
                    }
                    onSetInstitutionalUrl={(url) =>
                      setConvenio((c) => ({ ...c, documento_url: url }))
                    }
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
