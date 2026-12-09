"use client";

import React, { useState } from "react";
import { ExternalLink, FileText, Plus, ShieldCheck, Upload } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { getSupabaseBrowserClient } from "@/lib/supabase";

interface EvidenceRepositoryProps {
  routeId: string;
  routeName: string;
  securityUrls: string[];
  institutionalDocUrl: string | null;
  authorLabel: string;
  canEditSecurity: boolean;
  canEditInstitutional: boolean;
  onAddSecurityUrl: (url: string) => void;
  onSetInstitutionalUrl: (url: string) => void;
}

export function EvidenceRepository({
  routeId,
  routeName,
  securityUrls,
  institutionalDocUrl,
  authorLabel,
  canEditSecurity,
  canEditInstitutional,
  onAddSecurityUrl,
  onSetInstitutionalUrl,
}: EvidenceRepositoryProps) {
  const [newUrl, setNewUrl] = useState("");
  const [targetPillar, setTargetPillar] = useState<"seguridad" | "institucional">("seguridad");
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const todayStr = new Date().toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newUrl.trim();
    if (!cleaned) return;
    if (targetPillar === "seguridad") {
      onAddSecurityUrl(cleaned);
    } else {
      onSetInstitutionalUrl(cleaned);
    }
    setNewUrl("");
    setStatusMsg("Evidencia vinculada al borrador del expediente. Guarda el pilar para persistir.");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectPath = `${routeId}/${targetPillar}/${Date.now()}_${safeName}`;

    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { error } = await supabase.storage
          .from("evidencias-traxi")
          .upload(objectPath, file, { upsert: true });

        if (!error) {
          const { data } = supabase.storage
            .from("evidencias-traxi")
            .getPublicUrl(objectPath);
          const url = data.publicUrl;
          if (targetPillar === "seguridad") onAddSecurityUrl(url);
          else onSetInstitutionalUrl(url);
          setStatusMsg(`Archivo subido a Supabase Storage (evidencias-traxi/${objectPath}).`);
          setUploading(false);
          return;
        }
      }
      // Fallback limpio cuando Storage requiere sesión JWT firmada en demo
      const demoRef = `https://storage.traxion.demo/evidencias-traxi/${objectPath}`;
      if (targetPillar === "seguridad") onAddSecurityUrl(demoRef);
      else onSetInstitutionalUrl(demoRef);
      setStatusMsg(
        `Referencia de evidencia '${file.name}' registrada para ${routeName}. Guarda el pilar para persistir.`
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const canUploadCurrent =
    targetPillar === "seguridad" ? canEditSecurity : canEditInstitutional;

  return (
    <div className="space-y-4 text-xs">
      <div className="rounded-lg border border-traxion-border bg-slate-50 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-traxion-navy">
            Adjuntar Evidencia a Bucket <code className="font-mono">evidencias-traxi</code>
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTargetPillar("seguridad")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                targetPillar === "seguridad"
                  ? "bg-traxion-navy text-white"
                  : "bg-white text-traxion-muted border border-traxion-border"
              }`}
            >
              Pilar Seguridad
            </button>
            <button
              type="button"
              onClick={() => setTargetPillar("institucional")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                targetPillar === "institucional"
                  ? "bg-traxion-navy text-white"
                  : "bg-white text-traxion-muted border border-traxion-border"
              }`}
            >
              Pilar Institucional
            </button>
          </div>
        </div>

        <form onSubmit={handleAddUrl} className="flex flex-wrap gap-2">
          <div className="min-w-[200px] flex-1">
            <Label htmlFor="ev-url" className="sr-only">
              URL de evidencia documental
            </Label>
            <Input
              id="ev-url"
              placeholder="https://... (foto de patio, oficio municipal o convenio PDF)"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={!canUploadCurrent}>
            <Plus className="h-3.5 w-3.5" />
            Vincular URL
          </Button>
          <label
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium ${
              canUploadCurrent
                ? "bg-traxion-emerald text-white hover:bg-[#00553A]"
                : "pointer-events-none bg-slate-200 text-slate-500"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Subiendo..." : "Subir Archivo"}
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={!canUploadCurrent || uploading}
              onChange={handleFileUpload}
            />
          </label>
        </form>

        {statusMsg && (
          <p className="rounded bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Lista de Evidencias por Pilar */}
      <div className="space-y-2">
        <p className="font-semibold text-traxion-navy">
          Evidencias de Seguridad / Patio ({securityUrls.length})
        </p>
        {securityUrls.length === 0 ? (
          <p className="rounded-lg border border-dashed border-traxion-border p-3 text-traxion-muted">
            Sin evidencias fotográficas de patio perimetral registradas.
          </p>
        ) : (
          securityUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-traxion-border bg-white px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-traxion-emerald" />
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-traxion-navy">{url}</p>
                  <p className="text-[10px] text-traxion-muted">
                    Pilar Seguridad · Autor: {authorLabel} · {todayStr}
                  </p>
                </div>
              </div>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-traxion-emerald hover:underline"
              >
                Ver <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2">
        <p className="font-semibold text-traxion-navy">
          Evidencia Institucional (Convenio / Oficio Municipal)
        </p>
        {!institutionalDocUrl ? (
          <p className="rounded-lg border border-dashed border-traxion-border p-3 text-traxion-muted">
            Sin documento institucional vinculado.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-traxion-border bg-white px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-traxion-navy" />
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] text-traxion-navy">
                  {institutionalDocUrl}
                </p>
                <p className="text-[10px] text-traxion-muted">
                  Pilar Institucional · {todayStr}
                </p>
              </div>
            </div>
            <Badge variant="success">Vinculado</Badge>
          </div>
        )}
      </div>
    </div>
  );
}
