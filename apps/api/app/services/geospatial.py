"""Servicio geoespacial: distancia geodesica WGS84, OSRM con fallback y GeoJSON."""

import math
from typing import Any

import httpx

EARTH_RADIUS_KM = 6371.0088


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


def estimate_road_distance_km(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    osrm_base_url: str = "https://router.project-osrm.org",
    timeout_seconds: float = 4.0,
    fallback_factor: float = 1.22,
    use_osrm: bool = True,
) -> tuple[float, float, str]:
    """Calcula distancia geodesica y vial (OSRM con fallback automatico a factor vial)."""
    geodesic_km = haversine_km(lat1, lon1, lat2, lon2)
    fallback_road_km = round(geodesic_km * fallback_factor, 2)

    if not use_osrm or not osrm_base_url:
        return geodesic_km, fallback_road_km, "geodesic_fallback"

    url = (
        f"{osrm_base_url.rstrip('/')}/route/v1/driving/"
        f"{lon1},{lat1};{lon2},{lat2}?overview=false"
    )
    try:
        with httpx.Client(timeout=timeout_seconds) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                routes = payload.get("routes") or []
                if routes and "distance" in routes[0]:
                    road_km = round(float(routes[0]["distance"]) / 1000.0, 2)
                    return geodesic_km, road_km, "osrm"
    except Exception:
        pass

    return geodesic_km, fallback_road_km, "geodesic_fallback"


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
