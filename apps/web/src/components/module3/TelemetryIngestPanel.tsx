"use client";

import React, { useState } from "react";
import { Download, FileUp, Send, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useRole } from "@/context/RoleContext";
import { ApiError, ingestTelemetryManual, uploadTelemetryFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  DtcCatalogEntry,
  DtcCodeItem,
  FleetPredictResponse,
  FleetUnitDetail,
} from "@/types/api";

interface TelemetryIngestPanelProps {
  unit: FleetUnitDetail;
  catalog: DtcCatalogEntry[];
  onPredictionUpdated: (pred: FleetPredictResponse) => void;
}

export function TelemetryIngestPanel({
  unit,
  catalog,
  onPredictionUpdated,
}: TelemetryIngestPanelProps) {
  const { activeRole, hasRole } = useRole();
  const canIngest = hasRole("gestor_flota", "direccion_comite");

  const [mode, setMode] = useState<"manual" | "archivo">("manual");
  const [temp, setTemp] = useState(
    String(unit.ultima_telemetria?.temperatura_motor_c ?? 92.0)
  );
  const [kml, setKml] = useState(
    String(unit.ultima_telemetria?.consumo_combustible_km_l ?? 4.1)
  );
  const [diasMant, setDiasMant] = useState(
    String(unit.ultima_telemetria?.dias_desde_ultimo_mantenimiento ?? 35)
  );
  const [fallas12m, setFallas12m] = useState(
    String(unit.ultima_telemetria?.fallas_previas_12m ?? 1)
  );
  const [kmActual, setKmActual] = useState(String(unit.kilometraje_actual));
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canIngest) return;
    setSubmitting(true);
    setError(null);

    const dtcs: DtcCodeItem[] = selectedCodes.map((code) => {
      const entry = catalog.find((c) => c.code === code);
      return {
        codigo: code,
        severidad: entry?.severity ?? "media",
        subsistema: entry?.subsystem ?? "general",
        descripcion: entry?.description,
      };
    });

    try {
      const pred = await ingestTelemetryManual(
        unit.id_unidad,
        {
          temperatura_motor_c: Number(temp),
          consumo_combustible_km_l: Number(kml),
          codigos_dtc_obd: dtcs,
          dias_desde_ultimo_mantenimiento: Number(diasMant),
          fallas_previas_12m: Number(fallas12m),
          kilometraje_actual: Number(kmActual),
        },
        activeRole
      );
      onPredictionUpdated(pred);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Error al registrar telemetría OBD-II."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canIngest) return;
    setSubmitting(true);
    setError(null);
    try {
      const pred = await uploadTelemetryFile(unit.id_unidad, file, activeRole);
      onPredictionUpdated(pred);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Formato CSV/JSON inválido para telemetría."
      );
    } finally {
      setSubmitting(false);
      e.target.value = "";
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      "temperatura_motor_c,consumo_combustible_km_l,codigos_dtc_obd,dias_desde_ultimo_mantenimiento,fallas_previas_12m",
      '108.5,2.75,"P0217;P0562",132,3',
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `telemetria_${unit.numero_economico}_demo.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>Ingesta de Telemetría OBD-II ({unit.numero_economico})</CardTitle>
          <CardDescription>
            Captura manual o carga CSV/JSON con recálculo automático RN-05
          </CardDescription>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold",
              mode === "manual"
                ? "bg-traxion-navy text-white"
                : "border border-traxion-border bg-white text-traxion-muted"
            )}
          >
            Manual OBD-II
          </button>
          <button
            type="button"
            onClick={() => setMode("archivo")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold",
              mode === "archivo"
                ? "bg-traxion-navy text-white"
                : "border border-traxion-border bg-white text-traxion-muted"
            )}
          >
            Archivo CSV / JSON
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        {!canIngest && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Rol actual (<strong className="font-mono">{activeRole}</strong>): cambia a{" "}
              <strong>Gestor de Flota</strong> o <strong>Dirección</strong> para ingresar telemetría.
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
            {error}
          </div>
        )}

        {mode === "manual" ? (
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label htmlFor="obd-temp">Temp. Motor (°C)</Label>
                <Input
                  id="obd-temp"
                  type="number"
                  step="0.1"
                  required
                  value={temp}
                  onChange={(e) => setTemp(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="obd-kml">Consumo (km/L)</Label>
                <Input
                  id="obd-kml"
                  type="number"
                  step="0.1"
                  min="0.5"
                  required
                  value={kml}
                  onChange={(e) => setKml(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="obd-days">Días sin Mantenimiento</Label>
                <Input
                  id="obd-days"
                  type="number"
                  min="0"
                  required
                  value={diasMant}
                  onChange={(e) => setDiasMant(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="obd-fails">Fallas Previas (12m)</Label>
                <Input
                  id="obd-fails"
                  type="number"
                  min="0"
                  required
                  value={fallas12m}
                  onChange={(e) => setFallas12m(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="obd-km">Kilometraje Actual</Label>
                <Input
                  id="obd-km"
                  type="number"
                  min="0"
                  required
                  value={kmActual}
                  onChange={(e) => setKmActual(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Códigos DTC OBD-II SAE J2012 Activos ({selectedCodes.length})</Label>
              <div className="flex flex-wrap gap-1.5">
                {catalog.map((item) => {
                  const active = selectedCodes.includes(item.code);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => toggleCode(item.code)}
                      title={item.description}
                      className={cn(
                        "rounded-md border px-2 py-1 font-mono text-[11px] font-semibold transition-colors",
                        active
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-traxion-border bg-slate-50 text-traxion-navy hover:bg-slate-100"
                      )}
                    >
                      {item.code} · {item.subsystem}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={!canIngest || submitting}>
                <Send className="h-4 w-4" />
                {submitting ? "Ejecutando XGBoost..." : "Enviar Telemetría y Predecir"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3 rounded-xl border border-dashed border-traxion-border bg-slate-50 p-5 text-center">
            <FileUp className="mx-auto h-7 w-7 text-traxion-emerald" />
            <div>
              <p className="font-semibold text-traxion-navy">
                Sube archivo CSV o JSON de lecturas OBD-II
              </p>
              <p className="mt-1 text-[11px] text-traxion-muted">
                Columnas CSV: <code className="font-mono">temperatura_motor_c, consumo_combustible_km_l, codigos_dtc_obd, dias_desde_ultimo_mantenimiento, fallas_previas_12m</code>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <label
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-4 text-xs font-semibold",
                  canIngest
                    ? "bg-traxion-emerald text-white hover:bg-[#00553A]"
                    : "pointer-events-none bg-slate-200 text-slate-500"
                )}
              >
                <FileUp className="h-4 w-4" />
                {submitting ? "Procesando..." : "Seleccionar CSV / JSON"}
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  className="hidden"
                  disabled={!canIngest || submitting}
                  onChange={handleFileChange}
                />
              </label>
              <Button type="button" size="sm" variant="outline" onClick={handleDownloadSampleCsv}>
                <Download className="h-3.5 w-3.5" />
                Descargar CSV demo
              </Button>
            </div>
            <Badge variant="neutral">Taxonomía SAE J2012 soportada</Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
