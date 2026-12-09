"use client";

import { ArrowRight, CheckCircle2, Clock, Lock, User } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { FlowStatusBadge } from "@/components/ui/status-badge";
import type { AuditLogEntry } from "@/types/api";

export function AuditTimeline({ entries }: { entries: AuditLogEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-traxion-border p-6 text-center text-xs text-traxion-muted">
        Sin eventos registrados aún en la bitácora inmutable de este expediente.
      </div>
    );
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
      {entries.map((entry) => (
        <li key={entry.id_bitacora} className="relative">
          <span className="absolute -left-[27px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-traxion-navy bg-white">
            <Lock className="h-2.5 w-2.5 text-traxion-navy" aria-hidden="true" />
          </span>

          <div className="rounded-xl border border-traxion-border bg-white p-4 shadow-sm text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {entry.estado_anterior && (
                  <>
                    <FlowStatusBadge status={entry.estado_anterior} />
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </>
                )}
                <FlowStatusBadge status={entry.estado_nuevo} />
                {entry.handoff_traxi_enviado && (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Handoff TRAXI ({entry.folio_handoff_traxi ?? "Enviado"})
                  </Badge>
                )}
              </div>

              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-traxion-muted">
                <Clock className="h-3 w-3" />
                {new Date(entry.timestamp).toLocaleString("es-MX")}
              </span>
            </div>

            <p className="font-semibold text-traxion-navy">{entry.motivo_categoria}</p>
            <p className="leading-relaxed text-traxion-ink">{entry.justificacion_detalle}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-traxion-muted">
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                Responsable: <strong className="text-traxion-navy">{entry.usuario_nombre || entry.usuario_responsable}</strong>
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                ID {entry.id_bitacora.slice(0, 8)}
              </span>
            </div>

            <details className="rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
              <summary className="cursor-pointer font-semibold text-traxion-navy">
                Ver snapshot de puntajes (inmutable)
              </summary>
              <pre className="mt-2 overflow-x-auto font-mono text-[10px] text-slate-700">
                {JSON.stringify(entry.snapshot_puntajes, null, 2)}
              </pre>
            </details>
          </div>
        </li>
      ))}
    </ol>
  );
}
