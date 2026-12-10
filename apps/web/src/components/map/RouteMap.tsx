"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Globe, Layers, Play, Square } from "lucide-react";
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

type MapFilterMode = "all" | "ready" | "veto" | "far50";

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
  const [filterMode, setFilterMode] = useState<MapFilterMode>("all");
  const [playbackActive, setPlaybackActive] = useState(false);
  const [playbackState, setPlaybackState] = useState<{ pct: number; km: number; total: number } | null>(null);

  useEffect(() => {
    setPlaybackActive(false);
    setPlaybackState(null);
  }, [props.selectedRouteId]);

  const filteredRoutes = useMemo(() => {
    if (filterMode === "all") return props.routes;
    return props.routes.filter((r) => {
      if (r.id_ruta === props.selectedRouteId) return true;
      if (filterMode === "ready") return r.estatus_flujo === "Aprobada" && !r.tiene_veto_activo;
      if (filterMode === "veto") return r.tiene_veto_activo || r.semaforo === "Rojo";
      if (filterMode === "far50") return (r.distancia_soporte_mecanico_km ?? 0) * 1.22 > 50;
      return true;
    });
  }, [props.routes, props.selectedRouteId, filterMode]);

  const hasRoadLine = (props.roadGeometries?.length ?? 0) > 0;

  return (
    <div
      className={`glass-card relative w-full overflow-hidden rounded-[22px] ${
        props.compact ? "h-[460px] lg:h-[560px]" : "h-[500px] lg:h-[620px]"
      }`}
    >
      <LeafletMapInner
        {...props}
        routes={filteredRoutes}
        cameraMode={cameraMode}
        cameraTick={cameraTick}
        playbackActive={playbackActive}
        onPlaybackProgress={(pct, km, total) => setPlaybackState({ pct, km, total })}
        onPlaybackEnd={() => setPlaybackActive(false)}
        onSelectRoute={(id) => {
          setCameraMode("route");
          props.onSelectRoute(id);
        }}
      />

      {/* Camera, Quick Filter & Deployment Playback Controls */}
      <div className="absolute left-14 right-14 top-3 z-[400] flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="glass-bar pointer-events-auto inline-flex items-center gap-1 rounded-full p-1">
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

        <div className="glass-bar pointer-events-auto hidden items-center gap-1 rounded-full p-1 md:inline-flex">
          {(
            [
              { id: "all", label: "Todas" },
              { id: "ready", label: "Listas" },
              { id: "veto", label: "Con Veto" },
              { id: "far50", label: "> 50 km" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilterMode(f.id);
                if (f.id !== "all") {
                  setCameraMode("national");
                  setCameraTick((t) => t + 1);
                }
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                filterMode === f.id
                  ? "glass-segmented-active font-semibold text-[#0062CC]"
                  : "text-traxion-muted hover:text-traxion-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {hasRoadLine && (
          <button
            type="button"
            onClick={() => {
              if (playbackActive) {
                setPlaybackActive(false);
              } else {
                setCameraMode("route");
                setPlaybackState({ pct: 0, km: 0, total: props.roadGeometries![0].distancia_vial_estimada_km });
                setPlaybackActive(true);
              }
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-[0_2px_10px_rgba(0,122,255,0.35)] transition hover:brightness-105"
          >
            {playbackActive ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Detener Simulación
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                Simular Despliegue
              </>
            )}
          </button>
        )}
      </div>

      {/* Live Playback HUD */}
      {playbackState && (
        <div className="glass-bar animate-fade-up pointer-events-none absolute bottom-14 right-3 z-[400] w-60 rounded-2xl p-3 text-[11px]">
          <div className="flex items-center justify-between font-semibold text-traxion-ink">
            <span>Despliegue vial OSRM</span>
            <span className="font-mono text-[#0062CC]">{playbackState.pct}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0A9CFF] to-[#00C47E] transition-all duration-100"
              style={{ width: `${playbackState.pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-traxion-muted">
            <span className="font-mono">
              {playbackState.km.toFixed(1)} / {playbackState.total.toFixed(1)} km
            </span>
            <span className={playbackState.total > 50 ? "font-semibold text-[#C2410C]" : "font-semibold text-[#007A52]"}>
              {playbackState.total > 50 ? "RN-02 (>50 km)" : "Cobertura OK"}
            </span>
          </div>
        </div>
      )}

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
