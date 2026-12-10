"""Servicio geoespacial: distancia geodesica WGS84, OSRM con fallback y GeoJSON."""

from concurrent.futures import ThreadPoolExecutor
import math
import threading
import time
from typing import Any
from urllib.parse import urlparse

import httpx

EARTH_RADIUS_KM = 6371.0088

_OSRM_CACHE_TTL_SECONDS = 3600.0
_OSRM_COOLDOWN_SECONDS = 60.0
_OSRM_LOCK = threading.RLock()
_OSRM_CACHE: dict[tuple[str, float, float, float, float], tuple[float, float, str, float]] = {}
_OSRM_GEOM_CACHE: dict[
    tuple[str, float, float, float, float], tuple[list[list[float]], float, str, float]
] = {}
_OSRM_COOLDOWN: dict[str, float] = {}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calcula la distancia geodesica aproximada sobre WGS84 en kilometros."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(EARTH_RADIUS_KM * c, 2)


def _is_local_host(base_url: str) -> bool:
    host = (urlparse(base_url).hostname or "").lower()
    return host in {"localhost", "127.0.0.1", "::1"}


def estimate_road_distance_km(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    osrm_base_url: str = "https://router.project-osrm.org",
    timeout_seconds: float = 1.2,
    fallback_factor: float = 1.22,
    use_osrm: bool = True,
) -> tuple[float, float, str]:
    """Calcula distancia geodesica y vial (OSRM con cache TTL, cooldown y fallback)."""
    geodesic_km = haversine_km(lat1, lon1, lat2, lon2)
    fallback_road_km = round(geodesic_km * fallback_factor, 2)

    if not use_osrm or not osrm_base_url:
        return geodesic_km, fallback_road_km, "geodesic_fallback"

    base = osrm_base_url.rstrip("/")
    is_local = _is_local_host(base)
    now = time.monotonic()
    cache_key = (
        base,
        round(lat1, 4),
        round(lon1, 4),
        round(lat2, 4),
        round(lon2, 4),
    )

    with _OSRM_LOCK:
        cached = _OSRM_CACHE.get(cache_key)
        if cached and (now - cached[3]) < _OSRM_CACHE_TTL_SECONDS:
            return cached[0], cached[1], cached[2]
        if not is_local:
            cooldown_until = _OSRM_COOLDOWN.get(base, 0.0)
            if now < cooldown_until:
                return geodesic_km, fallback_road_km, "geodesic_fallback"

    url = f"{base}/route/v1/driving/{lon1},{lat1};{lon2},{lat2}?overview=false"
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                routes = payload.get("routes") or []
                if routes and "distance" in routes[0]:
                    road_km = round(float(routes[0]["distance"]) / 1000.0, 2)
                    with _OSRM_LOCK:
                        _OSRM_CACHE[cache_key] = (geodesic_km, road_km, "osrm", time.monotonic())
                    return geodesic_km, road_km, "osrm"
    except Exception:
        if not is_local:
            with _OSRM_LOCK:
                _OSRM_COOLDOWN[base] = time.monotonic() + _OSRM_COOLDOWN_SECONDS

    return geodesic_km, fallback_road_km, "geodesic_fallback"


def estimate_road_distances_batch(
    origin_lat: float,
    origin_lon: float,
    targets: list[tuple[float, float]],
    osrm_base_url: str = "https://router.project-osrm.org",
    timeout_seconds: float = 1.2,
    fallback_factor: float = 1.22,
    use_osrm: bool = True,
) -> list[tuple[float, float, str]]:
    """Resuelve distancias viales OSRM en paralelo para multiples destinos."""
    if not targets:
        return []
    if not use_osrm or len(targets) == 1:
        return [
            estimate_road_distance_km(
                origin_lat,
                origin_lon,
                t_lat,
                t_lon,
                osrm_base_url=osrm_base_url,
                timeout_seconds=timeout_seconds,
                fallback_factor=fallback_factor,
                use_osrm=use_osrm,
            )
            for t_lat, t_lon in targets
        ]

    with ThreadPoolExecutor(max_workers=min(3, len(targets))) as executor:
        futures = [
            executor.submit(
                estimate_road_distance_km,
                origin_lat,
                origin_lon,
                t_lat,
                t_lon,
                osrm_base_url,
                timeout_seconds,
                fallback_factor,
                True,
            )
            for t_lat, t_lon in targets
        ]
        return [f.result() for f in futures]


def _build_smooth_curved_arc(
    lat1: float, lon1: float, lat2: float, lon2: float, steps: int = 12
) -> list[list[float]]:
    """Genera una curva geodesica suave como respaldo visual cuando OSRM no responde."""
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    length = math.hypot(dlat, dlon) or 1e-6
    perp_lat = -dlon / length
    perp_lon = dlat / length
    offset_scale = min(0.18, max(0.015, length * 0.08))

    coords: list[list[float]] = []
    for i in range(steps + 1):
        t = i / steps
        arc = math.sin(math.pi * t) * offset_scale
        lat = round(lat1 + dlat * t + perp_lat * arc, 6)
        lon = round(lon1 + dlon * t + perp_lon * arc, 6)
        coords.append([lat, lon])
    return coords


def fetch_road_geometry(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    osrm_base_url: str = "https://router.project-osrm.org",
    timeout_seconds: float = 1.5,
    fallback_factor: float = 1.22,
    use_osrm: bool = True,
) -> tuple[list[list[float]], float, str]:
    """Obtiene trazo carretero GeoJSON real via OSRM o arco suave en fallback."""
    geo_km = haversine_km(lat1, lon1, lat2, lon2)
    fallback_road = round(geo_km * fallback_factor, 2)
    fallback_coords = _build_smooth_curved_arc(lat1, lon1, lat2, lon2)

    if not use_osrm or not osrm_base_url:
        return fallback_coords, fallback_road, "geodesic_curve_fallback"

    base = osrm_base_url.rstrip("/")
    is_local = _is_local_host(base)
    now = time.monotonic()
    cache_key = (
        base,
        round(lat1, 4),
        round(lon1, 4),
        round(lat2, 4),
        round(lon2, 4),
    )

    with _OSRM_LOCK:
        cached = _OSRM_GEOM_CACHE.get(cache_key)
        if cached and (now - cached[3]) < _OSRM_CACHE_TTL_SECONDS:
            return cached[0], cached[1], cached[2]
        if not is_local and now < _OSRM_COOLDOWN.get(base, 0.0):
            return fallback_coords, fallback_road, "geodesic_curve_fallback"

    url = (
        f"{base}/route/v1/driving/{lon1},{lat1};{lon2},{lat2}"
        "?overview=simplified&geometries=geojson"
    )
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                routes = payload.get("routes") or []
                if routes and routes[0].get("geometry", {}).get("coordinates"):
                    raw_coords = routes[0]["geometry"]["coordinates"]
                    latlon_coords = [
                        [round(float(pt[1]), 6), round(float(pt[0]), 6)]
                        for pt in raw_coords
                        if isinstance(pt, (list, tuple)) and len(pt) >= 2
                    ]
                    if len(latlon_coords) >= 2:
                        road_km = round(float(routes[0]["distance"]) / 1000.0, 2)
                        with _OSRM_LOCK:
                            _OSRM_GEOM_CACHE[cache_key] = (
                                latlon_coords,
                                road_km,
                                "osrm",
                                time.monotonic(),
                            )
                        return latlon_coords, road_km, "osrm"
    except Exception:
        if not is_local:
            with _OSRM_LOCK:
                _OSRM_COOLDOWN[base] = time.monotonic() + _OSRM_COOLDOWN_SECONDS

    return fallback_coords, fallback_road, "geodesic_curve_fallback"


def fetch_road_geometries_batch(
    origin_lat: float,
    origin_lon: float,
    targets: list[tuple[float, float]],
    osrm_base_url: str = "https://router.project-osrm.org",
    timeout_seconds: float = 1.5,
    fallback_factor: float = 1.22,
    use_osrm: bool = True,
) -> list[tuple[list[list[float]], float, str]]:
    """Obtiene geometrias carreteras en paralelo para multiples aliados."""
    if not targets:
        return []
    if not use_osrm or len(targets) == 1:
        return [
            fetch_road_geometry(
                origin_lat,
                origin_lon,
                t_lat,
                t_lon,
                osrm_base_url=osrm_base_url,
                timeout_seconds=timeout_seconds,
                fallback_factor=fallback_factor,
                use_osrm=use_osrm,
            )
            for t_lat, t_lon in targets
        ]

    with ThreadPoolExecutor(max_workers=min(3, len(targets))) as executor:
        futures = [
            executor.submit(
                fetch_road_geometry,
                origin_lat,
                origin_lon,
                t_lat,
                t_lon,
                osrm_base_url,
                timeout_seconds,
                fallback_factor,
                True,
            )
            for t_lat, t_lon in targets
        ]
        return [f.result() for f in futures]


def build_circle_polygon_coords(
    lat: float, lon: float, radius_km: float = 15.0, points: int = 16
) -> list[list[float]]:
    """Genera anillo GeoJSON cerrado aproximado alrededor de una coordenada."""
    ring: list[list[float]] = []
    lat_deg_per_km = 1.0 / 111.32
    cos_lat = max(0.2, math.cos(math.radians(lat)))
    lon_deg_per_km = 1.0 / (111.32 * cos_lat)
    for i in range(points):
        angle = (2.0 * math.pi * i) / points
        p_lon = round(lon + radius_km * lon_deg_per_km * math.cos(angle), 6)
        p_lat = round(lat + radius_km * lat_deg_per_km * math.sin(angle), 6)
        ring.append([p_lon, p_lat])
    ring.append(ring[0])
    return ring


def build_route_geofence_geojson(
    route: dict[str, Any], nearest_allies: list[dict[str, Any]]
) -> dict[str, Any]:
    """Construye FeatureCollection GeoJSON con punto de ruta, geocerca y aliados cercanos."""
    lat = float(route["latitud"])
    lon = float(route["longitud"])
    features: list[dict[str, Any]] = [
        {
            "type": "Feature",
            "properties": {
                "kind": "ruta_candidata",
                "id_ruta": str(route["id_ruta"]),
                "nombre": route["nombre"],
                "estatus_flujo": str(route["estatus_flujo"]),
            },
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
        },
        {
            "type": "Feature",
            "properties": {
                "kind": "geocerca_operativa_15km",
                "id_ruta": str(route["id_ruta"]),
                "radio_km": 15.0,
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [build_circle_polygon_coords(lat, lon, 15.0)],
            },
        },
    ]

    for ally in nearest_allies:
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "kind": "aliado_soporte",
                    "id_aliado": str(ally["id_aliado"]),
                    "nombre": ally["nombre"],
                    "tipo": str(ally["tipo"]),
                    "distancia_geodesica_km": float(ally["distancia_geodesica_km"]),
                    "distancia_vial_estimada_km": float(
                        ally["distancia_vial_estimada_km"]
                    ),
                    "dentro_de_cobertura": bool(ally["dentro_de_cobertura"]),
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(ally["longitud"]), float(ally["latitud"])],
                },
            }
        )

    return {"type": "FeatureCollection", "features": features}
