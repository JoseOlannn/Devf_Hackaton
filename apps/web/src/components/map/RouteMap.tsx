"use client";

import dynamic from "next/dynamic";
import { Layers } from "lucide-react";
import type { AliadoCercanoItem, AliadoResponse, RouteSummary } from "@/types/api";

const LeafletMapInner = dynamic(() => import("./LeafletMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-100 text-xs font-medium text-traxion-muted">
      Cargando mapa geoespacial Leaflet / PostGIS...
    </div>
  ),
});

interface RouteMapProps {
  compact?: boolean;
  routes: RouteSummary[];
  allies: AliadoResponse[];
  selectedRouteId: string | null;
  nearestAllies: AliadoCercanoItem[];
  pickMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  showCoverageRadii: boolean;
  onSelectRoute: (idRuta: string) => void;
  onPickCoords: (lat: number, lng: number) => void;
}

export function RouteMap(props: RouteMapProps) {
  const hasMapbox = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "").trim().startsWith("pk.");

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-traxion-border bg-white shadow-card ${
        props.compact ? "h-full min-h-[400px]" : "h-[460px] sm:h-[520px]"
      }`}
    >
      <LeafletMapInner {...props} />

      {/* Provider Badge & Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2 rounded-lg border border-traxion-border bg-white/95 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1 font-semibold text-traxion-navy">
          <Layers className="h-3.5 w-3.5 text-traxion-emerald" />
          {hasMapbox ? "Leaflet + Mapbox" : "Leaflet + Esri / OSM"}
        </span>
        <span className="text-slate-300">|</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-traxion-emerald" /> Ruta Viable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-traxion-amber" /> Condicionada
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-traxion-danger" /> Veto / No Viable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-traxion-navy" /> Base TRAXION
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-traxion-signal" /> Taller Aliado
        </span>
      </div>
    </div>
  );
}
