"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { AliadoCercanoItem, AliadoResponse, RouteSummary } from "@/types/api";

interface LeafletMapInnerProps {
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
  pickMode,
  pickedCoords,
  showCoverageRadii,
  onSelectRoute,
  onPickCoords,
}: LeafletMapInnerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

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

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      window.clearTimeout(invalidateTimer);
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

  // Renderizado de capas: radios, rutas, aliados y lineas a 3 aliados cercanos
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1) Radios de cobertura y marcadores de aliados
    allies.forEach((ally) => {
      const color = getAllyColor(ally.tipo);
      if (showCoverageRadii) {
        L.circle([ally.latitud, ally.longitud], {
          radius: ally.radio_cobertura_km * 1000,
          color,
          weight: 1.2,
          opacity: 0.45,
          fillColor: color,
          fillOpacity: 0.06,
          dashArray: "4 4",
        }).addTo(group);
      }

      const allyIcon = L.divIcon({
        className: "traxi-ally-pin",
        html: `<div style="width:14px;height:14px;border-radius:4px;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);"></div>`,
        iconSize: [14, 14],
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

    // 2) Lineas de auxilio tecnico hacia los 3 puntos mas cercanos de la ruta seleccionada
    const selectedRoute = routes.find((r) => r.id_ruta === selectedRouteId);
    if (selectedRoute && nearestAllies.length > 0) {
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
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${isSelected ? "3px solid #0B1F3A" : "2px solid #ffffff"};box-shadow:0 2px 6px rgba(11,31,58,.4);"></div>`,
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
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#E05A1E;border:3px solid #fff;box-shadow:0 0 0 3px rgba(224,90,30,.35);"></div>`,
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
    pickedCoords,
    showCoverageRadii,
    onSelectRoute,
  ]);

  // Centrar suavemente cuando cambia la ruta seleccionada (si no estamos capturando clic)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickMode || !selectedRouteId) return;
    const selected = routes.find((r) => r.id_ruta === selectedRouteId);
    if (selected) {
      map.flyTo([selected.latitud, selected.longitud], 9, { duration: 0.6 });
    }
  }, [selectedRouteId, routes, pickMode]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full rounded-xl"
      aria-label="Mapa geoespacial interactivo de rutas y aliados TRAXION"
    />
  );
}
