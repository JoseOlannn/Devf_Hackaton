"use client";

import React, { useState } from "react";
import { Gavel, ShieldAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useRole } from "@/context/RoleContext";
import { ApiError, submitRouteDictamen } from "@/lib/api";
import type { AuditLogEntry, EstatusFlujo, RouteSummary } from "@/types/api";

interface DictamenModalProps {
  open: boolean;
  route: RouteSummary;
  onClose: () => void;
  onSubmitted: (entry: AuditLogEntry) => void;
}

export function DictamenModal({
  open,
  route,
  onClose,
  onSubmitted,
}: DictamenModalProps) {
  const { activeRole, hasRole } = useRole();
  const canDictaminate = hasRole("direccion_comite");

  const [nuevoEstatus, setNuevoEstatus] = useState<EstatusFlujo>(
    route.tiene_veto_activo ? "Condicionada" : "Aprobada"
  );
  const [motivo, setMotivo] = useState("Dictamen Colegiado Comité");
  const [justificacion, setJustificacion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const trimmedLen = justificacion.trim().length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDictaminate || trimmedLen < 10) return;
    setSubmitting(true);
    setError(null);
    try {
      const entry = await submitRouteDictamen(
        route.id_ruta,
        {
          nuevo_estatus: nuevoEstatus,
          motivo_categoria: motivo.trim(),
          justificacion_detalle: justificacion.trim(),
        },
        activeRole
      );
      setJustificacion("");
      onSubmitted(entry);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar el dictamen colegiado."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dictamen-modal-title"
    >
      <div className="glass-modal w-full max-w-lg rounded-[26px]">
        <div className="flex items-center justify-between border-b border-slate-200/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F4FF] text-[#0062CC]">
              <Gavel className="h-4 w-4" />
            </div>
            <div>
              <h3 id="dictamen-modal-title" className="font-display text-base font-semibold text-traxion-ink">
                Dictamen Colegiado (RN-03)
              </h3>
              <p className="text-xs text-traxion-muted">{route.nombre}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-traxion-muted hover:bg-slate-200/50 hover:text-traxion-ink"
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {!canDictaminate && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Solo <strong>Dirección / Comité Aprobador</strong> puede dictaminar rutas (rol actual:{" "}
                <strong className="font-mono">{activeRole}</strong>).
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
              {error}
            </div>
          )}

          <div>
            <Label htmlFor="dict-status">Dictamen Final</Label>
            <Select
              id="dict-status"
              value={nuevoEstatus}
              onChange={(e) => setNuevoEstatus(e.target.value as EstatusFlujo)}
            >
              <option value="Aprobada">Aprobada (habilita vigencia de 90 días)</option>
              <option value="Condicionada">Condicionada (pendiente de mitigación)</option>
              <option value="Rechazada">Rechazada (Descartada)</option>
              <option value="En Revision">En Revisión</option>
              <option value="Requiere Revalidacion">Requiere Revalidación</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="dict-cat">Categoría / Motivo</Label>
            <Input
              id="dict-cat"
              required
              minLength={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="dict-just">
                Justificación Detallada Obligatoria (RN-03)
              </Label>
              <span className="font-mono text-[11px] text-traxion-muted">
                {trimmedLen}/10 mín.
              </span>
            </div>
            <textarea
              id="dict-just"
              rows={4}
              required
              placeholder="Documenta el fundamento técnico, social y de seguridad para la bitácora inmutable..."
              value={justificacion}
              onChange={(e) => setJustificacion(e.target.value)}
              className="w-full rounded-lg border border-traxion-border bg-white p-3 text-sm text-traxion-ink placeholder:text-slate-400 focus:border-traxion-emerald focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-traxion-muted">
              Se guardará de forma inmutable (solo INSERT) en <code className="font-mono">bitacora_decision</code> con snapshot exacto de puntajes.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!canDictaminate || trimmedLen < 10 || submitting}
            >
              {submitting ? "Registrando..." : "Firmar Dictamen Inmutable"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
