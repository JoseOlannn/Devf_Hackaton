"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Globe, Layers } from "lucide-react";
import type { MapCameraMode } from "./LeafletMapInner";
import type {
  AliadoCercanoItem,
  AliadoResponse,
  RoadGeometryItem,
  RouteSummary,
} from "@/types/api";

const LeafletMapInner = dynamic(() => import("./LeafletMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-[22px] bg-slate-100/70 text-xs font-medium text-traxion-muted">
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
  roadGeometries?: RoadGeometryItem[];
  pickMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  showCoverageRadii: boolean;
  onSelectRoute: (idRuta: string) => void;
  onPickCoords: (lat: number, lng: number) => void;
}

export function RouteMap(props: RouteMapProps) {
  const hasMapbox = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "").trim().startsWith("pk.");
  const [cameraMode, setCameraMode] = useState<MapCameraMode>("route");
  const [cameraTick, setCameraTick] = useState(0);

  return (
    <div
      className={`glass-card relative w-full overflow-hidden rounded-[22px] ${
        props.compact ? "h-[460px] lg:h-[560px]" : "h-[500px] lg:h-[620px]"
      }`}
    >
      <LeafletMapInner
        {...props}
        cameraMode={cameraMode}
        cameraTick={cameraTick}
        onSelectRoute={(id) => {
          setCameraMode("route");
          props.onSelectRoute(id);
        }}
      />

      {/* Camera View Controls */}
      <div className="glass-bar absolute left-14 top-3 z-[400] inline-flex items-center gap-1 rounded-full p-1">
        <button
          type="button"
          onClick={() => {
            setCameraMode("route");
            setCameraTick((t) => t + 1);
          }}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
            cameraMode === "route"
              ? "glass-segmented-active font-semibold text-[#0062CC]"
              : "text-traxion-muted hover:text-traxion-ink"
          }`}
        >
          <Crosshair className="h-3 w-3" />
          Enfocar Ruta
        </button>
        <button
          type="button"
          onClick={() => {
            setCameraMode("national");
            setCameraTick((t) => t + 1);
          }}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
            cameraMode === "national"
              ? "glass-segmented-active font-semibold text-[#0062CC]"
              : "text-traxion-muted hover:text-traxion-ink"
          }`}
        >
          <Globe className="h-3 w-3" />
          Vista Nacional
        </button>
      </div>

      {/* Provider Badge & Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2 rounded-full border border-white/85 bg-white/85 px-3.5 py-1.5 text-[11px] shadow-glass-sm backdrop-blur-xl">
        <span className="inline-flex items-center gap-1 font-semibold text-traxion-ink">
          <Layers className="h-3.5 w-3.5 text-[#0088FF]" />
          {hasMapbox ? "Leaflet + Mapbox" : "OSRM + Esri / OSM"}
        </span>
        <span className="text-slate-300">|</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#00C47E]" /> Viable
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F0A]" /> Condicionada
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF3B30]" /> Veto
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0088FF]" /> Base TRAXION
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#FF6B2C]" /> Taller
        </span>
      </div>
    </div>
  );
}
