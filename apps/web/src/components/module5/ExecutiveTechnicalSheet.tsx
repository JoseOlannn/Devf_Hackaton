"use client";

import { RoutixLogo } from "@/components/brand/RoutixLogo";
import { FlowStatusBadge, RiskBadge, SemaphoreBadge } from "@/components/ui/status-badge";
import { formatDateShort, formatKm, formatNumber, formatPct } from "@/lib/utils";
import type { AuditLogEntry, HandoffStatusResponse, RouteDetailResponse } from "@/types/api";

interface ExecutiveTechnicalSheetProps {
  detail: RouteDetailResponse;
  handoffStatus: HandoffStatusResponse | null;
  latestAudit: AuditLogEntry | null;
  folioConfirmacion?: string | null;
}

export function ExecutiveTechnicalSheet({
  detail,
  handoffStatus,
  latestAudit,
  folioConfirmacion,
}: ExecutiveTechnicalSheetProps) {
  const { ruta, checklist_seguridad, convenio_institucional, evaluacion_triangulo, aliados_cercanos } =
    detail;

  return (
    <article
      aria-label="Ficha Técnica Ejecutiva Pre-Despliegue"
      className="print-sheet rounded-2xl border border-traxion-border bg-white p-6 shadow-card text-xs text-traxion-ink sm:p-8"
    >
      {/* Document Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1D1D1F] pb-4">
        <div className="flex items-start gap-3">
          <RoutixLogo size="md" showWordmark={false} />
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0062CC]">
              Routix · Grupo TRAXION · Fundación TRAXION
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-traxion-ink">
              Ficha Técnica Ejecutiva de Viabilidad Pre-Despliegue
            </h3>
            <p className="mt-0.5 text-xs text-traxion-muted">
              Expediente: <span className="font-mono">{ruta.id_ruta}</span> · Emisión:{" "}
              {new Date().toLocaleDateString("es-MX")}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            <FlowStatusBadge status={ruta.estatus_flujo} />
            <SemaphoreBadge
              semaforo={evaluacion_triangulo?.semaforo ?? ruta.semaforo}
              hasVeto={evaluacion_triangulo?.tiene_veto_activo ?? ruta.tiene_veto_activo}
            />
          </div>
          {folioConfirmacion && (
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
              Folio TRAXI: {folioConfirmacion}
            </span>
          )}
        </div>
      </header>

      {/* Section 1: Route & Social Context */}
      <section className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
          <h4 className="font-display text-sm font-bold text-traxion-navy">
            1. Datos Territoriales y Demanda Social
          </h4>
          <p><strong>Ruta:</strong> {ruta.nombre}</p>
          <p><strong>Operación:</strong> {ruta.tipo_operacion === "educativa" ? "Educativa (En Ruta por la Educación)" : "Corporativa"}</p>
          <p><strong>Ubicación:</strong> {ruta.localidad}, {ruta.municipio}, {ruta.estado}</p>
          <p className="font-mono text-[11px]">
            <strong>WGS84:</strong> {ruta.latitud.toFixed(5)}, {ruta.longitud.toFixed(5)}
          </p>
          <p>
            <strong>Beneficiarios:</strong> {formatNumber(ruta.poblacion_objetivo)} hab. ·{" "}
            <strong>Rezago INEA:</strong> {formatPct(ruta.rezago_educativo_pct)} ·{" "}
            <strong>Duración:</strong> {ruta.duracion_meses} meses
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
          <h4 className="font-display text-sm font-bold text-traxion-navy">
            2. Triángulo No Negociable &amp; Vetos RN-01
          </h4>
          <p>
            <strong>Puntaje Global Ponderado:</strong>{" "}
            <span className="font-mono font-bold">
              {(evaluacion_triangulo?.puntaje_global ?? ruta.puntaje_global ?? 0).toFixed(2)} / 100
            </span>
          </p>
          <p className="font-mono text-[11px]">
            Seguridad: {(evaluacion_triangulo?.score_seguridad ?? 0).toFixed(1)} · Soporte:{" "}
            {(evaluacion_triangulo?.score_soporte_tecnico ?? 0).toFixed(1)} · Institucional:{" "}
            {(evaluacion_triangulo?.score_institucional ?? 0).toFixed(1)}
          </p>
          <p>
            <strong>Veto Activo:</strong>{" "}
            {evaluacion_triangulo?.tiene_veto_activo ? "SÍ (No Viable)" : "NO (Cumple RN-01)"}
          </p>
          <p>
            <strong>Vigencia restante (RN-04):</strong>{" "}
            {handoffStatus?.dias_vigencia_restantes !== null &&
            handoffStatus?.dias_vigencia_restantes !== undefined
              ? `${handoffStatus.dias_vigencia_restantes} días naturales`
              : "Pendiente de dictamen Aprobada"}
          </p>
        </div>
      </section>

      {/* Section 2: Safety, Institutional & Fleet */}
      <section className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
          <h4 className="font-display text-sm font-bold text-traxion-navy">
            3. Resguardo Nocturno y Acreditación Institucional
          </h4>
          <p>
            <strong>Alerta Estatal:</strong> {checklist_seguridad?.nivel_alerta_estatal ?? "N/D"} ·{" "}
            <strong>Patio Nocturno:</strong>{" "}
            {checklist_seguridad?.tiene_patio_nocturno ? "Confirmado" : "No confirmado"}
          </p>
          <p>
            <strong>Perímetro:</strong>{" "}
            {checklist_seguridad?.tiene_muros_perimetrales ? "Muros OK" : "Sin muros"} ·{" "}
            {checklist_seguridad?.tiene_iluminacion ? "Iluminación OK" : "Sin iluminación"} ·{" "}
            {checklist_seguridad?.vigilancia_confirmada ? "Vigilancia 24/7" : "Sin velador"}
          </p>
          <p>
            <strong>Convenio:</strong> {convenio_institucional?.entidad_educativa ?? "N/D"} (
            {convenio_institucional?.estatus_convenio_educativo ?? "Pendiente"}) ·{" "}
            <strong>Permiso Municipal:</strong>{" "}
            {convenio_institucional?.permiso_municipal_estatus ?? "Pendiente"}
          </p>
          <p>
            <strong>Vigencia Convenio:</strong>{" "}
            {formatDateShort(convenio_institucional?.fecha_vigencia)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
          <h4 className="font-display text-sm font-bold text-traxion-navy">
            4. Soporte Técnico Cercano y Unidad FleetPredict
          </h4>
          <p className="flex items-center gap-2">
            <strong>Unidad Preasignada:</strong>{" "}
            <span className="font-mono font-bold">
              {ruta.unidad_numero_economico ?? "Sin asignar"}
            </span>
            <RiskBadge risk={ruta.unidad_nivel_riesgo} />
          </p>
          <p>
            <strong>Soporte Mecánico más cercano:</strong>{" "}
            <span className="font-mono">{formatKm(ruta.distancia_soporte_mecanico_km)}</span> (Límite RN-02: 50.0 km para Alto/Crítico)
          </p>
          <ul className="mt-1 space-y-0.5 text-[11px] text-traxion-muted">
            {aliados_cercanos.slice(0, 3).map((a, i) => (
              <li key={a.id_aliado}>
                #{i + 1} {a.nombre} ({a.tipo}):{" "}
                <span className="font-mono text-traxion-ink">
                  {a.distancia_geodesica_km.toFixed(1)} km / vial {a.distancia_vial_estimada_km.toFixed(1)} km
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Section 3: Audit Snapshot */}
      <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
        <h4 className="font-display text-sm font-bold text-traxion-navy">
          5. Último Registro en Bitácora Inmutable (RN-03)
        </h4>
        {latestAudit ? (
          <>
            <p>
              <strong>{latestAudit.motivo_categoria}</strong> ({latestAudit.estado_nuevo}) ·{" "}
              <span className="font-mono text-[11px]">
                {new Date(latestAudit.timestamp).toLocaleString("es-MX")}
              </span>
            </p>
            <p>{latestAudit.justificacion_detalle}</p>
            <p className="text-[11px] text-traxion-muted">
              Responsable: {latestAudit.usuario_nombre || latestAudit.usuario_responsable}
            </p>
          </>
        ) : (
          <p className="text-traxion-muted">Sin dictamen registrado en bitácora.</p>
        )}
      </section>

      {/* Signatures Block for Print */}
      <footer className="mt-8 grid gap-6 pt-6 sm:grid-cols-3 text-center text-[11px]">
        <div className="border-t border-slate-400 pt-2">
          <p className="font-semibold text-traxion-navy">Dirección / Comité Aprobador</p>
          <p className="text-traxion-muted">Autorización Handoff TRAXI</p>
        </div>
        <div className="border-t border-slate-400 pt-2">
          <p className="font-semibold text-traxion-navy">Responsable de Seguridad</p>
          <p className="text-traxion-muted">Validación de Resguardo</p>
        </div>
        <div className="border-t border-slate-400 pt-2">
          <p className="font-semibold text-traxion-navy">Gestor de Flota / Enlace</p>
          <p className="text-traxion-muted">Certificación Unidad y Convenio</p>
        </div>
      </footer>
    </article>
  );
}
