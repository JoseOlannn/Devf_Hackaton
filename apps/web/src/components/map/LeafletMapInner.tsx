"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type {
  AliadoCercanoItem,
  AliadoResponse,
  RoadGeometryItem,
  RouteSummary,
} from "@/types/api";

export type MapCameraMode = "route" | "national";

interface LeafletMapInnerProps {
  routes: RouteSummary[];
  allies: AliadoResponse[];
  selectedRouteId: string | null;
  nearestAllies: AliadoCercanoItem[];
  roadGeometries?: RoadGeometryItem[];
  cameraMode: MapCameraMode;
  cameraTick: number;
  playbackActive?: boolean;
  onPlaybackProgress?: (pct: number, currentKm: number, totalKm: number) => void;
  onPlaybackEnd?: () => void;
  pickMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  showCoverageRadii: boolean;
  onSelectRoute: (idRuta: string) => void;
  onPickCoords: (lat: number, lng: number) => void;
}

function getRouteColor(route: RouteSummary): string {
  if (route.tiene_veto_activo || route.semaforo === "Rojo") return "#FF3B30";
  if (route.semaforo === "Amarillo") return "#FF9F0A";
  if (route.semaforo === "Verde") return "#00C47E";
  return "#0088FF";
}

function getAllyColor(tipo: AliadoResponse["tipo"]): string {
  switch (tipo) {
    case "Base TRAXION":
      return "#0088FF";
    case "Taller Mecanico":
      return "#FF6B2C";
    case "Conectividad":
      return "#38BDF8";
    case "Energia":
      return "#8B5CF6";
  }
}

export default function LeafletMapInner({
  routes,
  allies,
  selectedRouteId,
  nearestAllies,
  roadGeometries = [],
  cameraMode,
  cameraTick,
  playbackActive = false,
  onPlaybackProgress,
  onPlaybackEnd,
  pickMode,
  pickedCoords,
  showCoverageRadii,
  onSelectRoute,
  onPickCoords,
}: LeafletMapInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onProgressRef = useRef(onPlaybackProgress);
  const onEndRef = useRef(onPlaybackEnd);
  onProgressRef.current = onPlaybackProgress;
  onEndRef.current = onPlaybackEnd;

  // Inicializar instancia Leaflet una sola vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [20.5, -100.5],
      zoom: 6,
      zoomControl: true,
    });

    const esriStreetLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
      }
    );

    const osmLayer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }
    );

    const satelliteLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
      }
    );

    const baseLayers: Record<string, L.TileLayer> = {
      "Mapa Vial (Esri)": esriStreetLayer,
      "OpenStreetMap": osmLayer,
      "Satélite (Esri)": satelliteLayer,
    };

    const mapboxToken = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "").trim();
    if (mapboxToken.startsWith("pk.")) {
      const mapboxLayer = L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
        {
          attribution: '&copy; <a href="https://www.mapbox.com/">Mapbox</a>',
          tileSize: 512,
          zoomOffset: -1,
          maxZoom: 19,
        }
      );
      baseLayers["Mapbox Streets"] = mapboxLayer;
      mapboxLayer.addTo(map);
    } else {
      let switchedToFallback = false;
      esriStreetLayer.on("tileerror", () => {
        if (!switchedToFallback) {
          switchedToFallback = true;
          if (!map.hasLayer(osmLayer)) {
            osmLayer.addTo(map);
          }
        }
      });
      esriStreetLayer.addTo(map);
    }

    L.control.layers(baseLayers, undefined, { position: "topright" }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const invalidateTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    const handleResize = () => map.invalidateSize();
    window.addEventListener("resize", handleResize);

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      window.clearTimeout(invalidateTimer);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Captura de clic en mapa cuando pickMode esta activo
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (!pickMode) return;
      onPickCoords(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    };

    map.on("click", handleClick);
    const el = map.getContainer();
    el.style.cursor = pickMode ? "crosshair" : "";

    return () => {
      map.off("click", handleClick);
      el.style.cursor = "";
    };
  }, [pickMode, onPickCoords]);

  // Renderizado de capas: radios contextuales, rutas carreteras reales, rutas y aliados
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const nearestIds = new Set(nearestAllies.map((a) => a.id_aliado));

    // 1) Radios de cobertura contextuales (evitar sopa simetrica de circulos)
    allies.forEach((ally) => {
      const color = getAllyColor(ally.tipo);
      const isRelevant = nearestIds.has(ally.id_aliado);
      if (showCoverageRadii && (cameraMode === "national" || isRelevant)) {
        L.circle([ally.latitud, ally.longitud], {
          radius: ally.radio_cobertura_km * 1000,
          color,
          weight: isRelevant ? 1.5 : 1,
          opacity: isRelevant ? 0.52 : 0.22,
          fillColor: color,
          fillOpacity: isRelevant ? 0.05 : 0.025,
          dashArray: isRelevant ? "5 5" : "2 6",
        }).addTo(group);
      }

      const allyIcon = L.divIcon({
        className: "traxi-ally-pin",
        html: `<div style="width:${isRelevant ? 15 : 12}px;height:${isRelevant ? 15 : 12}px;border-radius:4px;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);"></div>`,
        iconSize: [15, 15],
        iconAnchor: [7, 7],
      });

      L.marker([ally.latitud, ally.longitud], { icon: allyIcon })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${ally.nombre}</strong><br/>
            <span>${ally.tipo} · Radio: <b>${ally.radio_cobertura_km} km</b></span><br/>
            <span style="color:#475569">${ally.contacto}</span>
          </div>`
        )
        .addTo(group);
    });

    // 2) Trazos carreteros reales OSRM (o arcos suaves en respaldo)
    const selectedRoute = routes.find((r) => r.id_ruta === selectedRouteId);
    if (selectedRoute && roadGeometries.length > 0) {
      roadGeometries.forEach((geom, index) => {
        if (!geom.coordinates || geom.coordinates.length < 2) return;
        const lineColor = geom.dentro_de_cobertura ? "#00C47E" : "#FF6B2C";
        // Halo blanco inferior estilo Apple Maps
        L.polyline(geom.coordinates, {
          color: "#FFFFFF",
          weight: index === 0 ? 7 : 5,
          opacity: 0.78,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(group);

        const roadLine = L.polyline(geom.coordinates, {
          color: lineColor,
          weight: index === 0 ? 4 : 2.8,
          opacity: 0.92,
          lineCap: "round",
          lineJoin: "round",
          dashArray: geom.fuente === "osrm" ? (index === 0 ? "10 8" : undefined) : "8 6",
          className: index === 0 ? "routix-road-flow" : undefined,
        }).addTo(group);

        roadLine.bindTooltip(
          `#${index + 1} ${geom.nombre}: vial ${geom.distancia_vial_estimada_km.toFixed(1)} km (${geom.fuente === "osrm" ? "Ruta real OSRM" : "Estimada"})`,
          { sticky: true }
        );

        if (index === 0 && geom.coordinates.length >= 2) {
          const midPt = geom.coordinates[Math.floor(geom.coordinates.length / 2)];
          const etaMin = Math.max(6, Math.round(geom.distancia_vial_estimada_km * 1.15));
          const exceeds50 = geom.distancia_vial_estimada_km > 50;
          const badgeIcon = L.divIcon({
            className: "routix-mid-pill",
            html: `<div style="white-space:nowrap;transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:9999px;background:rgba(255,255,255,0.92);border:1px solid ${exceeds50 ? "#FB923C" : "#6EE7B7"};box-shadow:0 4px 12px rgba(15,23,42,0.16);font-size:10px;font-weight:700;color:${exceeds50 ? "#9A3412" : "#065F46"};">${geom.distancia_vial_estimada_km.toFixed(1)} km · ~${etaMin} min</div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          L.marker(midPt, { icon: badgeIcon, interactive: false, zIndexOffset: 420 }).addTo(group);
        }
      });
    } else if (selectedRoute && nearestAllies.length > 0) {
      nearestAllies.forEach((ally, index) => {
        const lineColor = ally.dentro_de_cobertura ? "#00C47E" : "#FF6B2C";
        const line = L.polyline(
          [
            [selectedRoute.latitud, selectedRoute.longitud],
            [ally.latitud, ally.longitud],
          ],
          {
            color: lineColor,
            weight: index === 0 ? 3 : 2,
            opacity: 0.85,
            dashArray: "7 5",
          }
        ).addTo(group);

        line.bindTooltip(
          `#${index + 1} ${ally.nombre}: ${ally.distancia_geodesica_km.toFixed(1)} km (vial ~${ally.distancia_vial_estimada_km.toFixed(1)} km)`,
          { sticky: true }
        );
      });
    }

    // 3) Marcadores de rutas candidatas
    routes.forEach((route) => {
      const color = getRouteColor(route);
      const isSelected = route.id_ruta === selectedRouteId;
      const size = isSelected ? 22 : 16;

      const routeIcon = L.divIcon({
        className: "traxi-route-pin",
        html: `<div style="position:relative;width:${size}px;height:${size}px;">${
          isSelected
            ? `<div class="routix-radar-ring" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid ${color};background:${color}33;"></div>`
            : ""
        }<div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${isSelected ? "3px solid #1D1D1F" : "2px solid #ffffff"};box-shadow:0 2px 8px rgba(15,23,42,.38);"></div></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([route.latitud, route.longitud], {
        icon: routeIcon,
        zIndexOffset: isSelected ? 500 : 100,
      }).addTo(group);

      marker.on("click", () => onSelectRoute(route.id_ruta));
      marker.bindTooltip(
        `${route.nombre} (${route.estatus_flujo})`,
        { direction: "top", offset: [0, -10] }
      );
    });

    // 4) Marcador temporal de nueva ruta seleccionada en el mapa
    if (pickedCoords) {
      const pickIcon = L.divIcon({
        className: "traxi-pick-pin",
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0088FF;border:3px solid #fff;box-shadow:0 0 0 4px rgba(0,136,255,.32);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: pickIcon,
        zIndexOffset: 700,
      })
        .bindTooltip("Nueva ruta candidata", { permanent: true, direction: "top" })
        .addTo(group);
    }
  }, [
    routes,
    allies,
    selectedRouteId,
    nearestAllies,
    roadGeometries,
    pickedCoords,
    showCoverageRadii,
    cameraMode,
    onSelectRoute,
  ]);

  // Encuadre inteligente fitBounds (ruta + 3 aliados cercanos, o Vista Nacional)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickMode) return;

    if (cameraMode === "national" && routes.length > 0) {
      const bounds = L.latLngBounds(
        routes.map((r) => [r.latitud, r.longitud] as [number, number])
      );
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 7, animate: true });
      return;
    }

    const selected = routes.find((r) => r.id_ruta === selectedRouteId);
    if (!selected) return;

    const points: [number, number][] = [[selected.latitud, selected.longitud]];
    nearestAllies.forEach((a) => points.push([a.latitud, a.longitud]));

    if (points.length > 1) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [54, 54], maxZoom: 11, animate: true });
    } else {
      map.flyTo([selected.latitud, selected.longitud], 9, { duration: 0.6 });
    }
  }, [selectedRouteId, routes, nearestAllies, pickMode, cameraMode, cameraTick]);

  // Simulacion animada de despliegue de unidad sobre la carretera OSRM #1
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !playbackActive || roadGeometries.length === 0) return;

    const primary = roadGeometries[0];
    const coords = [...(primary.coordinates || [])].reverse();
    if (coords.length < 2) return;

    const totalKm = primary.distancia_vial_estimada_km;
    const durationMs = 5500;
    const vehicleIcon = L.divIcon({
      className: "routix-vehicle-marker",
      html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:linear-gradient(180deg,#0A9CFF,#007AFF);border:2.5px solid #fff;box-shadow:0 4px 14px rgba(0,122,255,0.55);color:#fff;font-size:11px;font-weight:700;">TR</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker(coords[0], { icon: vehicleIcon, zIndexOffset: 900 })
      .bindTooltip("Despliegue TRAXION en curso", { direction: "top" })
      .addTo(map);

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const exactIdx = progress * (coords.length - 1);
      const idx = Math.min(coords.length - 2, Math.floor(exactIdx));
      const frac = exactIdx - idx;
      const [lat1, lng1] = coords[idx];
      const [lat2, lng2] = coords[idx + 1];
      marker.setLatLng([lat1 + (lat2 - lat1) * frac, lng1 + (lng2 - lng1) * frac]);
      onProgressRef.current?.(Math.round(progress * 100), Number((totalKm * progress).toFixed(1)), totalKm);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        onEndRef.current?.();
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      marker.remove();
    };
  }, [playbackActive, roadGeometries]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full rounded-[22px]"
      aria-label="Mapa geoespacial interactivo de rutas y aliados TRAXION"
    />
  );
}
