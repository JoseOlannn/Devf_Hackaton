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
      className={`glass-card relative w-full overflow-hidden rounded-[22px] ${
        props.compact ? "h-[460px] lg:h-[560px]" : "h-[500px] lg:h-[620px]"
      }`}
    >
      <LeafletMapInner {...props} />

      {/* Provider Badge & Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2 rounded-full border border-white/85 bg-white/80 px-3.5 py-1.5 text-[11px] shadow-glass-sm backdrop-blur-xl">
        <span className="inline-flex items-center gap-1 font-semibold text-traxion-ink">
          <Layers className="h-3.5 w-3.5 text-[#0088FF]" />
          {hasMapbox ? "Leaflet + Mapbox" : "Leaflet + Esri / OSM"}
        </span>
        <span className="text-slate-300">|</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#00C47E]" /> Ruta Viable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F0A]" /> Condicionada
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF3B30]" /> Veto / No Viable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0088FF]" /> Base TRAXION
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FF6B2C]" /> Taller Aliado
        </span>
      </div>
    </div>
  );
}
