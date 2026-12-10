"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  Compass,
  MapPin,
  PlusCircle,
  Radio,
  ShieldAlert,
} from "lucide-react";

import { RouteMap } from "@/components/map/RouteMap";
import { AlliesCatalogPanel } from "@/components/module1/AlliesCatalogPanel";
import { RouteCreateModal } from "@/components/module1/RouteCreateModal";
import { SocialRankingPanel } from "@/components/module1/SocialRankingPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlowStatusBadge, RiskBadge, SemaphoreBadge } from "@/components/ui/status-badge";
import { useRole } from "@/context/RoleContext";
import {
  ApiError,
  fetchAllies,
  fetchRouteDetail,
  fetchRoutes,
  fetchRoutesRanking,
} from "@/lib/api";
import { cn, formatKm, formatNumber, formatPct } from "@/lib/utils";
import type {
  AliadoResponse,
  RouteDetailResponse,
  RouteRankingItem,
  RouteSummary,
} from "@/types/api";

type TabId = "mapa" | "aliados" | "ranking";

export function RoutesModuleView({ compact = false }: { compact?: boolean }) {
  const { activeRole } = useRole();
  const searchParams = useSearchParams();
  const queryRouteId = searchParams.get("ruta");

  const [tab, setTab] = useState<TabId>("mapa");
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [allies, setAllies] = useState<AliadoResponse[]>([]);
  const [ranking, setRanking] = useState<RouteRankingItem[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RouteDetailResponse | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showRadii, setShowRadii] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [routesList, alliesList, rankingList] = await Promise.all([
        fetchRoutes(activeRole),
        fetchAllies(activeRole),
        fetchRoutesRanking(activeRole),
      ]);
      setRoutes(routesList);
      setAllies(alliesList);
      setRanking(rankingList);

      setSelectedRouteId((prev) => {
        if (queryRouteId && routesList.some((r) => r.id_ruta === queryRouteId)) {
          return queryRouteId;
        }
        if (prev && routesList.some((r) => r.id_ruta === prev)) return prev;
        return routesList[0]?.id_ruta ?? null;
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo cargar la información geoespacial."
      );
    } finally {
      setLoading(false);
    }
  }, [activeRole, queryRouteId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedRouteId) {
      setDetail(null);
      setLoadingDetail(false);
      return;
    }
    let active = true;
    setLoadingDetail(true);
    fetchRouteDetail(selectedRouteId, activeRole)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setLoadingDetail((prev) => prev);
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRouteId, activeRole]);

  const handleSelectRoute = useCallback((idRuta: string) => {
    setSelectedRouteId(idRuta);
    setTab("mapa");
  }, []);

  const handlePickCoords = useCallback((lat: number, lng: number) => {
    setPickedCoords({ lat, lng });
    setPickMode(false);
  }, []);

  const handleRouteCreated = async (created: RouteSummary) => {
    setShowCreateModal(false);
    setPickMode(false);
    setPickedCoords(null);
    setRoutes((prev) => [created, ...prev.filter((r) => r.id_ruta !== created.id_ruta)]);
    setSelectedRouteId(created.id_ruta);
    void loadAll();
  };

  const handleAllyCreated = async () => {
    await loadAll();
  };

  const selectedRoute = detail?.ruta ?? routes.find((r) => r.id_ruta === selectedRouteId) ?? null;
  const nearestAllies = detail?.aliados_cercanos ?? [];
  const exceeds50Km =
    selectedRoute?.distancia_soporte_mecanico_km !== null &&
    selectedRoute?.distancia_soporte_mecanico_km !== undefined &&
    selectedRoute.distancia_soporte_mecanico_km > 50;

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-traxion-ink">
              Rutas Candidatas y Territorio GIS
            </h2>
            <p className="mt-0.5 text-xs text-traxion-muted">
              Geolocalización, radios de cobertura TRAXION, 3 puntos de auxilio cercanos y ranking social
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200/80 bg-[#FEECEF]/90 px-4 py-3 text-xs text-[#991B1B] backdrop-blur-md">
          {error}
        </div>
      )}

      {/* Create Route Modal Card */}
      <RouteCreateModal
        open={showCreateModal}
        pickMode={pickMode}
        pickedCoords={pickedCoords}
        onTogglePickMode={() => setPickMode((v) => !v)}
        onClose={() => {
          setShowCreateModal(false);
          setPickMode(false);
        }}
        onCreated={handleRouteCreated}
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Vistas de Territorio GIS"
          className="glass-segmented inline-flex flex-wrap items-center rounded-full p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "mapa"}
            onClick={() => setTab("mapa")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
              tab === "mapa"
                ? "glass-segmented-active font-semibold text-[#0062CC]"
                : "text-traxion-muted hover:text-traxion-ink"
            )}
          >
            <MapPin className="h-3.5 w-3.5" />
            Mapa y 3 Aliados
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "aliados"}
            onClick={() => setTab("aliados")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
              tab === "aliados"
                ? "glass-segmented-active font-semibold text-[#0062CC]"
                : "text-traxion-muted hover:text-traxion-ink"
            )}
          >
            <Building2 className="h-3.5 w-3.5" />
            Catálogo ({allies.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ranking"}
            onClick={() => setTab("ranking")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
              tab === "ranking"
                ? "glass-segmented-active font-semibold text-[#0062CC]"
                : "text-traxion-muted hover:text-traxion-ink"
            )}
          >
            <Award className="h-3.5 w-3.5" />
            Ranking Social
          </button>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={showRadii ? "outline" : "ghost"}
            onClick={() => setShowRadii((v) => !v)}
          >
            <Radio className="h-3.5 w-3.5" />
            {showRadii ? "Ocultar Radios" : "Mostrar Radios"}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setTab("mapa");
              setShowCreateModal((v) => !v);
            }}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Nueva Ruta Candidata
          </Button>
        </div>
      </div>

      {/* Tab Content */}
      {tab === "mapa" && (
        <div className="space-y-4">
          {/* Quick Route Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {routes.map((route) => {
              const active = route.id_ruta === selectedRouteId;
              return (
                <button
                  key={route.id_ruta}
                  type="button"
                  onClick={() => setSelectedRouteId(route.id_ruta)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-all",
                    active
                      ? "border-[#0088FF]/40 bg-[#E8F4FF]/95 text-[#005BB5] shadow-glass-sm"
                      : "border-white/80 bg-white/70 text-traxion-ink hover:bg-white"
                  )}
                >
                  <span>{route.nombre}</span>
                  {route.puntaje_global !== null && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[11px]",
                        active ? "bg-[#0088FF] text-white" : "bg-slate-200/70 text-traxion-ink"
                      )}
                    >
                      {route.puntaje_global.toFixed(0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
            {/* Map Canvas */}
            <div className="lg:col-span-7 lg:h-full xl:col-span-8">
              <RouteMap
                compact={compact}
                routes={routes}
                allies={allies}
                selectedRouteId={selectedRouteId}
                nearestAllies={nearestAllies}
                pickMode={pickMode}
                pickedCoords={pickedCoords}
                showCoverageRadii={showRadii}
                onSelectRoute={handleSelectRoute}
                onPickCoords={handlePickCoords}
              />
            </div>

            {/* Right Inspector */}
            <div className="space-y-4 lg:col-span-5 xl:col-span-4">
              {selectedRoute ? (
                <>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <FlowStatusBadge status={selectedRoute.estatus_flujo} />
                        <SemaphoreBadge
                          semaforo={selectedRoute.semaforo}
                          hasVeto={selectedRoute.tiene_veto_activo}
                        />
                      </div>
                      <CardTitle className="flex items-center justify-between gap-2 pt-1 text-base">
                        <span>{selectedRoute.nombre}</span>
                        {loadingDetail && (
                          <span className="font-mono text-[10px] font-normal text-traxion-muted">
                            Actualizando...
                          </span>
                        )}
                      </CardTitle>
                      <CardDescription>
                        {selectedRoute.localidad}, {selectedRoute.municipio}, {selectedRoute.estado}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/80 bg-white/60 p-3.5">
                        <div>
                          <span className="text-[11px] text-traxion-muted">Población</span>
                          <p className="font-mono font-semibold text-traxion-ink">
                            {formatNumber(selectedRoute.poblacion_objetivo)} hab.
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-traxion-muted">Rezago INEA</span>
                          <p className="font-mono font-semibold text-traxion-ink">
                            {formatPct(selectedRoute.rezago_educativo_pct)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-traxion-muted">Coordenadas</span>
                          <p className="font-mono text-[11px] text-traxion-ink">
                            {selectedRoute.latitud.toFixed(4)}, {selectedRoute.longitud.toFixed(4)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-traxion-muted">Unidad</span>
                          <div className="mt-0.5">
                            <RiskBadge risk={selectedRoute.unidad_nivel_riesgo} />
                          </div>
                        </div>
                      </div>

                      {exceeds50Km && (
                        <div className="flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 p-2.5 text-xs text-orange-950">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-traxion-signal" />
                          <span>
                            <strong>Alerta RN-02 (&gt; 50 km):</strong> Soporte mecánico a{" "}
                            <strong className="font-mono">
                              {formatKm(selectedRoute.distancia_soporte_mecanico_km)}
                            </strong>
                            . Queda prohibido asignar unidades con riesgo <strong>Alto</strong> o{" "}
                            <strong>Crítico</strong>.
                          </span>
                        </div>
                      )}

                      {detail?.evaluacion_triangulo?.detalle_veto &&
                        detail.evaluacion_triangulo.detalle_veto.length > 0 && (
                          <div className="space-y-1.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
                            <p className="flex items-center gap-1.5 font-semibold">
                              <AlertTriangle className="h-4 w-4" />
                              Veto Preventivo RN-01 Activo
                            </p>
                            {detail.evaluacion_triangulo.detalle_veto.map((veto, i) => (
                              <p key={i} className="text-[11px]">
                                • {veto.mensaje}
                              </p>
                            ))}
                          </div>
                        )}
                    </CardContent>
                  </Card>

                  {/* 3 Nearest Support Points */}
                  <Card>
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <Compass className="h-4 w-4 text-traxion-emerald" />
                        <CardTitle>3 Puntos de Auxilio Más Cercanos</CardTitle>
                      </div>
                      <CardDescription>
                        Cálculo espacial PostGIS KNN + ruta vial (OSRM / fallback)
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {nearestAllies.length === 0 ? (
                        <p className="text-xs text-traxion-muted">
                          {loading ? "Calculando distancias..." : "Sin aliados calculados."}
                        </p>
                      ) : (
                        nearestAllies.map((ally, idx) => (
                          <div
                            key={ally.id_aliado}
                            className="rounded-2xl border border-white/80 bg-white/65 p-3.5 text-xs shadow-glass-sm"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-semibold text-traxion-ink">
                                  #{idx + 1} · {ally.nombre}
                                </p>
                                <p className="text-[11px] text-traxion-muted">
                                  {ally.tipo} · Radio {ally.radio_cobertura_km} km
                                </p>
                              </div>
                              {ally.dentro_de_cobertura ? (
                                <Badge variant="success">
                                  <CheckCircle2 className="h-3 w-3" /> En radio
                                </Badge>
                              ) : (
                                <Badge variant="danger">Fuera radio</Badge>
                              )}
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/50 pt-2 font-mono text-[11px]">
                              <span>
                                Geodésica: <strong>{ally.distancia_geodesica_km.toFixed(2)} km</strong>
                              </span>
                              <span>
                                Vial ({ally.fuente_distancia === "osrm" ? "OSRM" : "est."}):{" "}
                                <strong>{ally.distancia_vial_estimada_km.toFixed(2)} km</strong>
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </>
              ) : (
                <Card>
                  <CardContent className="p-6 text-center text-xs text-traxion-muted">
                    Selecciona una ruta en el mapa o en la barra superior.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {compact && (
            <Card>
              <CardHeader>
                <CardTitle>Ranking Social (INEA) vs. Viabilidad Logística</CardTitle>
                <CardDescription>
                  Priorización por impacto social y viabilidad de despliegue
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 p-4">
                {ranking.slice(0, 3).map((item) => (
                  <button
                    key={item.id_ruta}
                    type="button"
                    onClick={() => handleSelectRoute(item.id_ruta)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/80 bg-white/65 px-4 py-2.5 text-left text-xs transition-colors hover:bg-[#E8F4FF]/70"
                  >
                    <span className="font-semibold text-traxion-ink">
                      {item.posicion}. {item.nombre}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#0062CC]">
                      Score {item.score_combinado.toFixed(0)} · Rezago{" "}
                      {formatPct(item.rezago_educativo_pct)}
                    </span>
                  </button>
                ))}
                {ranking.length === 0 && (
                  <p className="px-2 py-3 text-xs text-traxion-muted">
                    {loading ? "Cargando ranking..." : "Sin rutas disponibles para el ranking."}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === "aliados" && (
        <AlliesCatalogPanel allies={allies} onAllyCreated={handleAllyCreated} />
      )}

      {tab === "ranking" && (
        <SocialRankingPanel ranking={ranking} onSelectRoute={handleSelectRoute} />
      )}
    </div>
  );
}
