"""Repositorio unificado para PostgreSQL+PostGIS y respaldo en memoria."""

from abc import ABC, abstractmethod
from copy import deepcopy
from datetime import datetime, timezone
import json
import threading
import time
from typing import Any
from uuid import UUID, uuid4

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import get_settings
from app.db.seed_data import build_initial_seed_state
from app.services.geospatial import (
    estimate_road_distance_km,
    estimate_road_distances_batch,
    haversine_km,
)


class DataRepository(ABC):
    """Contrato abstracto de acceso a datos del dominio TRAXI Pre-Route."""

    @abstractmethod
    def list_routes(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_route(self, id_ruta: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def create_route(self, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]: ...

    @abstractmethod
    def update_route_fields(self, id_ruta: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def list_allies(self, tipo: str | None = None, radio_min_km: float | None = None) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_ally(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def get_nearest_allies(
        self,
        id_ruta: UUID,
        limit: int = 3,
        solo_mecanicos: bool = False,
        use_osrm: bool = True,
    ) -> list[dict[str, Any]]: ...

    @abstractmethod
    def has_mechanical_support_in_coverage(self, id_ruta: UUID) -> bool: ...

    @abstractmethod
    def get_checklist(self, id_ruta: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def upsert_checklist(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]: ...

    @abstractmethod
    def get_convenio(self, id_ruta: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def upsert_convenio(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]: ...

    @abstractmethod
    def get_latest_evaluation(self, id_ruta: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def save_evaluation(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def list_units(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_unit(self, id_unidad: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def update_unit_fields(self, id_unidad: UUID, fields: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def get_latest_telemetry(self, id_unidad: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def save_telemetry(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def get_latest_prediction(self, id_unidad: UUID) -> dict[str, Any] | None: ...

    @abstractmethod
    def save_prediction(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def get_routes_by_assigned_unit(self, id_unidad: UUID) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_audit_log(self, id_ruta: UUID) -> list[dict[str, Any]]: ...

    @abstractmethod
    def append_audit_log(self, entry: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def enforce_expiry_90_days(self, actor_id: UUID) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_route_bundle(
        self, id_ruta: UUID, use_osrm: bool = False
    ) -> dict[str, Any] | None: ...

    @abstractmethod
    def get_routes_for_comparison(self, ids: list[UUID]) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_dashboard_snapshot(self) -> dict[str, Any]: ...

    def close(self) -> None:
        """Libera recursos asociados al repositorio (ej. pool de conexiones)."""
        return None


class InMemoryRepository(DataRepository):
    """Repositorio en memoria deterministico para pruebas unitarias y demo sin Docker."""

    def __init__(self) -> None:
        self.state = build_initial_seed_state()

    def _enrich_route(self, route: dict[str, Any]) -> dict[str, Any]:
        r = deepcopy(route)
        id_ruta = r["id_ruta"]
        ev = self.get_latest_evaluation(id_ruta)
        mech_allies = self.get_nearest_allies(id_ruta, limit=1, solo_mecanicos=True, use_osrm=False)
        r["semaforo"] = ev["semaforo"] if ev else None
        r["tiene_veto_activo"] = bool(ev["tiene_veto_activo"]) if ev else False
        r["distancia_soporte_mecanico_km"] = (
            float(mech_allies[0]["distancia_geodesica_km"]) if mech_allies else None
        )
        r["soporte_mecanico_en_cobertura"] = self.has_mechanical_support_in_coverage(id_ruta)

        unit_id = r.get("id_unidad_preasignada")
        if unit_id and unit_id in self.state["units"]:
            unit = self.state["units"][unit_id]
            pred = self.get_latest_prediction(unit_id)
            r["unidad_numero_economico"] = unit["numero_economico"]
            r["unidad_nivel_riesgo"] = pred["nivel_riesgo"] if pred else None
        else:
            r["unidad_numero_economico"] = None
            r["unidad_nivel_riesgo"] = None
        return r

    def list_routes(self) -> list[dict[str, Any]]:
        routes = [self._enrich_route(r) for r in self.state["routes"].values()]
        return sorted(routes, key=lambda x: x["created_at"], reverse=True)

    def get_route(self, id_ruta: UUID) -> dict[str, Any] | None:
        route = self.state["routes"].get(id_ruta)
        return self._enrich_route(route) if route else None

    def create_route(self, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        new_id = uuid4()
        now = datetime.now(timezone.utc)
        record = {
            "id_ruta": new_id,
            "nombre": payload["nombre"],
            "tipo_operacion": payload["tipo_operacion"],
            "estado": payload["estado"],
            "municipio": payload["municipio"],
            "localidad": payload["localidad"],
            "latitud": float(payload["latitud"]),
            "longitud": float(payload["longitud"]),
            "poblacion_objetivo": int(payload["poblacion_objetivo"]),
            "rezago_educativo_pct": float(payload["rezago_educativo_pct"]),
            "duracion_meses": int(payload["duracion_meses"]),
            "estatus_flujo": "En Evaluacion",
            "puntaje_global": None,
            "fecha_dictamen": None,
            "fecha_inicio_despliegue": None,
            "creado_por": user_id,
            "id_unidad_preasignada": None,
            "created_at": now,
        }
        self.state["routes"][new_id] = record
        return self._enrich_route(record)

    def update_route_fields(self, id_ruta: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        self.state["routes"][id_ruta].update(fields)
        return self._enrich_route(self.state["routes"][id_ruta])

    def list_allies(self, tipo: str | None = None, radio_min_km: float | None = None) -> list[dict[str, Any]]:
        items = [deepcopy(a) for a in self.state["allies"].values() if a.get("activo", True)]
        if tipo:
            items = [a for a in items if a["tipo"] == tipo]
        if radio_min_km is not None:
            items = [a for a in items if float(a["radio_cobertura_km"]) >= radio_min_km]
        return sorted(items, key=lambda a: a["nombre"])

    def create_ally(self, payload: dict[str, Any]) -> dict[str, Any]:
        new_id = uuid4()
        record = {
            "id_aliado": new_id,
            "nombre": payload["nombre"],
            "tipo": payload["tipo"],
            "latitud": float(payload["latitud"]),
            "longitud": float(payload["longitud"]),
            "radio_cobertura_km": float(payload["radio_cobertura_km"]),
            "capacidades": payload.get("capacidades", {}),
            "contacto": payload["contacto"],
            "activo": True,
        }
        self.state["allies"][new_id] = record
        return deepcopy(record)

    def get_nearest_allies(
        self,
        id_ruta: UUID,
        limit: int = 3,
        solo_mecanicos: bool = False,
        use_osrm: bool = True,
    ) -> list[dict[str, Any]]:
        route = self.state["routes"].get(id_ruta)
        if not route:
            return []
        settings = get_settings()
        candidates: list[tuple[float, dict[str, Any]]] = []
        for ally in self.state["allies"].values():
            if not ally.get("activo", True):
                continue
            if solo_mecanicos and ally["tipo"] not in ("Base TRAXION", "Taller Mecanico"):
                continue
            geo_km = haversine_km(route["latitud"], route["longitud"], ally["latitud"], ally["longitud"])
            candidates.append((geo_km, ally))

        candidates.sort(key=lambda item: item[0])
        selected = candidates[: max(1, limit)]
        results: list[dict[str, Any]] = []
        for geo_km, ally in selected:
            if use_osrm:
                geo_km, road_km, source = estimate_road_distance_km(
                    route["latitud"],
                    route["longitud"],
                    ally["latitud"],
                    ally["longitud"],
                    osrm_base_url=settings.osrm_base_url,
                    timeout_seconds=settings.osrm_timeout_seconds,
                    fallback_factor=settings.road_distance_fallback_factor,
                    use_osrm=True,
                )
            else:
                road_km = round(geo_km * settings.road_distance_fallback_factor, 2)
                source = "geodesic_fallback"

            results.append({
                "id_aliado": ally["id_aliado"],
                "nombre": ally["nombre"],
                "tipo": ally["tipo"],
                "radio_cobertura_km": float(ally["radio_cobertura_km"]),
                "distancia_geodesica_km": geo_km,
                "distancia_vial_estimada_km": road_km,
                "fuente_distancia": source,
                "dentro_de_cobertura": geo_km <= float(ally["radio_cobertura_km"]),
                "latitud": float(ally["latitud"]),
                "longitud": float(ally["longitud"]),
                "contacto": ally["contacto"],
            })
        return results

    def has_mechanical_support_in_coverage(self, id_ruta: UUID) -> bool:
        route = self.state["routes"].get(id_ruta)
        if not route:
            return False
        for ally in self.state["allies"].values():
            if ally.get("activo", True) and ally["tipo"] in ("Base TRAXION", "Taller Mecanico"):
                dist = haversine_km(route["latitud"], route["longitud"], ally["latitud"], ally["longitud"])
                if dist <= float(ally["radio_cobertura_km"]):
                    return True
        return False

    def get_checklist(self, id_ruta: UUID) -> dict[str, Any] | None:
        item = self.state["checklists"].get(id_ruta)
        return deepcopy(item) if item else None

    def upsert_checklist(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        self.state["checklists"][id_ruta] = deepcopy(payload)
        return deepcopy(payload)

    def get_convenio(self, id_ruta: UUID) -> dict[str, Any] | None:
        item = self.state["convenios"].get(id_ruta)
        return deepcopy(item) if item else None

    def upsert_convenio(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        self.state["convenios"][id_ruta] = deepcopy(payload)
        return deepcopy(payload)

    def get_latest_evaluation(self, id_ruta: UUID) -> dict[str, Any] | None:
        evals = self.state["evaluations"].get(id_ruta) or []
        if not evals:
            return None
        latest = max(evals, key=lambda e: e["fecha_evaluacion"])
        return deepcopy(latest)

    def save_evaluation(self, payload: dict[str, Any]) -> dict[str, Any]:
        ev = deepcopy(payload)
        ev.setdefault("id_evaluacion", uuid4())
        ev.setdefault("fecha_evaluacion", datetime.now(timezone.utc))
        self.state["evaluations"].setdefault(ev["id_ruta"], []).append(ev)
        self.state["routes"][ev["id_ruta"]]["puntaje_global"] = ev["puntaje_global"]
        return deepcopy(ev)

    def list_units(self) -> list[dict[str, Any]]:
        result = []
        for unit in self.state["units"].values():
            u = deepcopy(unit)
            u["ultima_telemetria"] = self.get_latest_telemetry(u["id_unidad"])
            u["ultima_prediccion"] = self.get_latest_prediction(u["id_unidad"])
            result.append(u)
        return sorted(result, key=lambda x: x["numero_economico"])

    def get_unit(self, id_unidad: UUID) -> dict[str, Any] | None:
        unit = self.state["units"].get(id_unidad)
        if not unit:
            return None
        u = deepcopy(unit)
        u["ultima_telemetria"] = self.get_latest_telemetry(id_unidad)
        u["ultima_prediccion"] = self.get_latest_prediction(id_unidad)
        return u

    def update_unit_fields(self, id_unidad: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        self.state["units"][id_unidad].update(fields)
        return self.get_unit(id_unidad)  # type: ignore[return-value]

    def get_latest_telemetry(self, id_unidad: UUID) -> dict[str, Any] | None:
        readings = self.state["telemetry"].get(id_unidad) or []
        if not readings:
            return None
        return deepcopy(max(readings, key=lambda t: t["fecha_lectura"]))

    def save_telemetry(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]:
        rec = deepcopy(payload)
        rec.setdefault("id_lectura", uuid4())
        rec["id_unidad"] = id_unidad
        rec.setdefault("fecha_lectura", datetime.now(timezone.utc))
        self.state["telemetry"].setdefault(id_unidad, []).append(rec)
        return deepcopy(rec)

    def get_latest_prediction(self, id_unidad: UUID) -> dict[str, Any] | None:
        preds = self.state["predictions"].get(id_unidad) or []
        if not preds:
            return None
        return deepcopy(max(preds, key=lambda p: p["fecha_prediccion"]))

    def save_prediction(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]:
        rec = deepcopy(payload)
        rec.setdefault("id_prediccion", uuid4())
        rec["id_unidad"] = id_unidad
        rec.setdefault("fecha_prediccion", datetime.now(timezone.utc))
        self.state["predictions"].setdefault(id_unidad, []).append(rec)
        return deepcopy(rec)

    def get_routes_by_assigned_unit(self, id_unidad: UUID) -> list[dict[str, Any]]:
        return [
            self._enrich_route(r)
            for r in self.state["routes"].values()
            if r.get("id_unidad_preasignada") == id_unidad
        ]

    def get_audit_log(self, id_ruta: UUID) -> list[dict[str, Any]]:
        items = []
        for entry in self.state["audit_log"]:
            if entry["id_ruta"] == id_ruta:
                e = deepcopy(entry)
                user = self.state["users"].get(e["usuario_responsable"])
                e["usuario_nombre"] = user["nombre_completo"] if user else None
                items.append(e)
        return sorted(items, key=lambda x: x["timestamp"], reverse=True)

    def append_audit_log(self, entry: dict[str, Any]) -> dict[str, Any]:
        rec = deepcopy(entry)
        rec.setdefault("id_bitacora", uuid4())
        rec.setdefault("timestamp", datetime.now(timezone.utc))
        self.state["audit_log"].append(rec)
        user = self.state["users"].get(rec["usuario_responsable"])
        rec["usuario_nombre"] = user["nombre_completo"] if user else None
        return rec

    def enforce_expiry_90_days(self, actor_id: UUID) -> list[dict[str, Any]]:
        now = datetime.now(timezone.utc)
        degraded: list[dict[str, Any]] = []
        for route in self.state["routes"].values():
            if route["estatus_flujo"] in ("Aprobada", "En Evaluacion") and route["fecha_inicio_despliegue"] is None:
                ref_dt = route["fecha_dictamen"] or route["created_at"]
                elapsed_days = int((now - ref_dt).total_seconds() // 86400)
                if elapsed_days > 90:
                    prev_status = route["estatus_flujo"]
                    route["estatus_flujo"] = "Requiere Revalidacion"
                    self.append_audit_log({
                        "id_ruta": route["id_ruta"],
                        "id_unidad_asignada": route.get("id_unidad_preasignada"),
                        "estado_anterior": prev_status,
                        "estado_nuevo": "Requiere Revalidacion",
                        "motivo_categoria": "RN-04 Vigencia Expirada (>90 dias)",
                        "justificacion_detalle": (
                            f"Degradacion automatica por superar {elapsed_days} dias naturales "
                            "sin inicio de despliegue fisico."
                        ),
                        "snapshot_puntajes": {
                            "puntaje_global": route.get("puntaje_global"),
                            "dias_sin_despliegue": elapsed_days,
                            "regla": "RN-04",
                        },
                        "usuario_responsable": actor_id,
                        "handoff_traxi_enviado": False,
                        "folio_handoff_traxi": None,
                    })
                    degraded.append({
                        "id_ruta": route["id_ruta"],
                        "nombre": route["nombre"],
                        "dias_transcurridos": elapsed_days,
                        "estado_anterior": prev_status,
                    })
        return degraded

    def get_route_bundle(
        self, id_ruta: UUID, use_osrm: bool = False
    ) -> dict[str, Any] | None:
        route = self.get_route(id_ruta)
        if not route:
            return None
        return {
            "route": route,
            "checklist": self.get_checklist(id_ruta),
            "convenio": self.get_convenio(id_ruta),
            "evaluation": self.get_latest_evaluation(id_ruta),
            "nearest_allies": self.get_nearest_allies(
                id_ruta, limit=3, solo_mecanicos=False, use_osrm=use_osrm
            ),
        }

    def get_routes_for_comparison(self, ids: list[UUID]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for rid in ids:
            route = self.get_route(rid)
            if not route:
                raise KeyError(f"Ruta {rid} no encontrada.")
            ev = self.get_latest_evaluation(rid)
            pred = (
                self.get_latest_prediction(route["id_unidad_preasignada"])
                if route.get("id_unidad_preasignada")
                else None
            )
            items.append({
                "id_ruta": rid,
                "nombre": route["nombre"],
                "estado": route["estado"],
                "tipo_operacion": str(route["tipo_operacion"]),
                "estatus_flujo": route["estatus_flujo"],
                "puntaje_global": route.get("puntaje_global"),
                "score_seguridad": ev.get("score_seguridad") if ev else None,
                "score_soporte_tecnico": ev.get("score_soporte_tecnico") if ev else None,
                "score_institucional": ev.get("score_institucional") if ev else None,
                "semaforo": route.get("semaforo"),
                "tiene_veto_activo": bool(route.get("tiene_veto_activo")),
                "distancia_soporte_mecanico_km": route.get("distancia_soporte_mecanico_km"),
                "poblacion_objetivo": route["poblacion_objetivo"],
                "rezago_educativo_pct": route["rezago_educativo_pct"],
                "unidad_numero_economico": route.get("unidad_numero_economico"),
                "unidad_nivel_riesgo": route.get("unidad_nivel_riesgo"),
                "unidad_probabilidad_falla": pred.get("probabilidad_falla") if pred else None,
            })
        return items

    def get_dashboard_snapshot(self) -> dict[str, Any]:
        routes = self.list_routes()
        units = self.list_units()
        for r in routes:
            ev = self.get_latest_evaluation(r["id_ruta"])
            r["detalle_veto"] = ev.get("detalle_veto") if ev else []

        fleet_health: dict[str, int] = {"Bajo": 0, "Medio": 0, "Alto": 0, "Critico": 0}
        for u in units:
            pred = u.get("ultima_prediccion")
            if pred:
                risk = str(pred["nivel_riesgo"])
                fleet_health[risk] = fleet_health.get(risk, 0) + 1

        return {"routes": routes, "fleet_health": fleet_health}


class PostgresRepository(DataRepository):
    """Repositorio PostgreSQL + PostGIS conectado via pool persistente y cache TTL."""

    _CACHE_TTL_SECONDS = 15.0

    def __init__(self, database_url: str) -> None:
        self.database_url = database_url
        self._pool = ConnectionPool(
            conninfo=database_url,
            min_size=2,
            max_size=10,
            open=True,
            kwargs={"row_factory": dict_row, "prepare_threshold": None},
        )
        self._cache_lock = threading.RLock()
        self._cache: dict[str, tuple[float, Any]] = {}

    def close(self) -> None:
        self._pool.close()

    def _cache_get(self, key: str) -> Any | None:
        with self._cache_lock:
            entry = self._cache.get(key)
            if not entry:
                return None
            expires_at, value = entry
            if time.monotonic() > expires_at:
                self._cache.pop(key, None)
                return None
            return deepcopy(value)

    def _cache_set(self, key: str, value: Any) -> None:
        with self._cache_lock:
            self._cache[key] = (time.monotonic() + self._CACHE_TTL_SECONDS, deepcopy(value))

    def _invalidate_cache(self) -> None:
        with self._cache_lock:
            self._cache.clear()

    @staticmethod
    def _normalize_route_row(row: dict[str, Any]) -> dict[str, Any]:
        for key in (
            "puntaje_global",
            "rezago_educativo_pct",
            "distancia_soporte_mecanico_km",
            "score_seguridad",
            "score_soporte_tecnico",
            "score_institucional",
            "score_factores_externos",
            "unidad_probabilidad_falla",
        ):
            if row.get(key) is not None:
                row[key] = float(row[key])
        if "tiene_veto_activo" in row:
            row["tiene_veto_activo"] = bool(row["tiene_veto_activo"])
        return row

    def list_routes(self) -> list[dict[str, Any]]:
        cached = self._cache_get("list_routes")
        if cached is not None:
            return cached
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.*, r.created_at
                FROM vw_resumen_rutas_viabilidad v
                JOIN ruta_candidata r ON r.id_ruta = v.id_ruta
                ORDER BY r.created_at DESC
                """
            )
            rows = [self._normalize_route_row(dict(r)) for r in cur.fetchall()]
        self._cache_set("list_routes", rows)
        return rows

    def get_route(self, id_ruta: UUID) -> dict[str, Any] | None:
        cache_key = f"route:{id_ruta}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.*, r.created_at
                FROM vw_resumen_rutas_viabilidad v
                JOIN ruta_candidata r ON r.id_ruta = v.id_ruta
                WHERE v.id_ruta = %s
                """,
                (id_ruta,),
            )
            row = cur.fetchone()
            normalized = self._normalize_route_row(dict(row)) if row else None
        if normalized is not None:
            self._cache_set(cache_key, normalized)
        return normalized

    def create_route(self, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        wkt = f"SRID=4326;POINT({float(payload['longitud'])} {float(payload['latitud'])})"
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO ruta_candidata (
                    nombre, tipo_operacion, estado, municipio, localidad,
                    geometria_punto, poblacion_objetivo, rezago_educativo_pct,
                    duracion_meses, creado_por
                )
                VALUES (%s, %s, %s, %s, %s, ST_GeogFromText(%s), %s, %s, %s, %s)
                RETURNING id_ruta
                """,
                (
                    payload["nombre"],
                    payload["tipo_operacion"],
                    payload["estado"],
                    payload["municipio"],
                    payload["localidad"],
                    wkt,
                    int(payload["poblacion_objetivo"]),
                    float(payload["rezago_educativo_pct"]),
                    int(payload["duracion_meses"]),
                    user_id,
                ),
            )
            new_id = cur.fetchone()["id_ruta"]
            conn.commit()
        self._invalidate_cache()
        return self.get_route(new_id)  # type: ignore[return-value]

    def update_route_fields(self, id_ruta: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        allowed = {
            "estatus_flujo",
            "puntaje_global",
            "fecha_dictamen",
            "fecha_inicio_despliegue",
            "id_unidad_preasignada",
        }
        filtered = {k: v for k, v in fields.items() if k in allowed}
        if filtered:
            set_clause = ", ".join(f"{col} = %s" for col in filtered)
            values = list(filtered.values()) + [id_ruta]
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    f"UPDATE ruta_candidata SET {set_clause} WHERE id_ruta = %s",
                    values,
                )
                conn.commit()
            self._invalidate_cache()
        return self.get_route(id_ruta)  # type: ignore[return-value]

    def list_allies(self, tipo: str | None = None, radio_min_km: float | None = None) -> list[dict[str, Any]]:
        cache_key = f"allies:{tipo or ''}:{radio_min_km if radio_min_km is not None else ''}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached
        clauses = ["activo = true"]
        params: list[Any] = []
        if tipo:
            clauses.append("tipo = %s")
            params.append(tipo)
        if radio_min_km is not None:
            clauses.append("radio_cobertura_km >= %s")
            params.append(radio_min_km)
        sql = f"""
            SELECT id_aliado, nombre, tipo,
                   ST_Y(ubicacion_punto::geometry) AS latitud,
                   ST_X(ubicacion_punto::geometry) AS longitud,
                   radio_cobertura_km::float AS radio_cobertura_km,
                   capacidades, contacto, activo
            FROM aliado_soporte
            WHERE {' AND '.join(clauses)}
            ORDER BY nombre ASC
        """
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(sql, params)
            rows = [dict(r) for r in cur.fetchall()]
        self._cache_set(cache_key, rows)
        return rows

    def create_ally(self, payload: dict[str, Any]) -> dict[str, Any]:
        wkt = f"SRID=4326;POINT({float(payload['longitud'])} {float(payload['latitud'])})"
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO aliado_soporte (nombre, tipo, ubicacion_punto, radio_cobertura_km, capacidades, contacto)
                VALUES (%s, %s, ST_GeogFromText(%s), %s, %s::jsonb, %s)
                RETURNING id_aliado, nombre, tipo,
                          ST_Y(ubicacion_punto::geometry) AS latitud,
                          ST_X(ubicacion_punto::geometry) AS longitud,
                          radio_cobertura_km::float AS radio_cobertura_km,
                          capacidades, contacto, activo
                """,
                (
                    payload["nombre"],
                    payload["tipo"],
                    wkt,
                    float(payload["radio_cobertura_km"]),
                    json.dumps(payload.get("capacidades", {})),
                    payload["contacto"],
                ),
            )
            row = dict(cur.fetchone())
            conn.commit()
        self._invalidate_cache()
        return row

    def _enrich_nearest_allies_rows(
        self,
        origin_lat: float,
        origin_lon: float,
        rows: list[dict[str, Any]],
        use_osrm: bool,
    ) -> list[dict[str, Any]]:
        if not rows:
            return rows
        if not use_osrm:
            for r in rows:
                r["fuente_distancia"] = "geodesic_fallback"
            return rows

        settings = get_settings()
        targets = [(float(r["latitud"]), float(r["longitud"])) for r in rows]
        distances = estimate_road_distances_batch(
            origin_lat,
            origin_lon,
            targets,
            osrm_base_url=settings.osrm_base_url,
            timeout_seconds=settings.osrm_timeout_seconds,
            fallback_factor=settings.road_distance_fallback_factor,
            use_osrm=True,
        )
        for r, (_, road_km, source) in zip(rows, distances):
            r["distancia_vial_estimada_km"] = road_km
            r["fuente_distancia"] = source
        return rows

    def get_nearest_allies(
        self,
        id_ruta: UUID,
        limit: int = 3,
        solo_mecanicos: bool = False,
        use_osrm: bool = True,
        route_coords: tuple[float, float] | None = None,
    ) -> list[dict[str, Any]]:
        cache_key = f"nearest:{id_ruta}:{limit}:{int(solo_mecanicos)}:{int(use_osrm)}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        with self._pool.connection() as conn, conn.cursor() as cur:
            if route_coords is None:
                cur.execute(
                    """
                    SELECT ST_Y(geometria_punto::geometry) AS lat,
                           ST_X(geometria_punto::geometry) AS lon
                    FROM ruta_candidata
                    WHERE id_ruta = %s
                    """,
                    (id_ruta,),
                )
                coords_row = cur.fetchone()
                if not coords_row:
                    return []
                origin_lat = float(coords_row["lat"])
                origin_lon = float(coords_row["lon"])
            else:
                origin_lat, origin_lon = route_coords

            cur.execute(
                """
                SELECT id_aliado, nombre, tipo,
                       radio_cobertura_km::float AS radio_cobertura_km,
                       distancia_geodesica_km::float AS distancia_geodesica_km,
                       distancia_vial_estimada_km::float AS distancia_vial_estimada_km,
                       dentro_de_cobertura, latitud, longitud, contacto
                FROM fn_aliados_mas_cercanos(%s, %s, %s)
                """,
                (id_ruta, max(1, limit), solo_mecanicos),
            )
            rows = [dict(r) for r in cur.fetchall()]

        enriched = self._enrich_nearest_allies_rows(origin_lat, origin_lon, rows, use_osrm)
        self._cache_set(cache_key, enriched)
        return enriched

    def has_mechanical_support_in_coverage(self, id_ruta: UUID) -> bool:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute("SELECT fn_soporte_mecanico_en_cobertura(%s) AS ok", (id_ruta,))
            row = cur.fetchone()
            return bool(row["ok"]) if row else False

    def get_checklist(self, id_ruta: UUID) -> dict[str, Any] | None:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT nivel_alerta_estatal, tiene_patio_nocturno, tiene_muros_perimetrales,
                       tiene_iluminacion, tiene_camaras_perimetrales, vigilancia_confirmada,
                       apropiacion_comunitaria_score::float AS apropiacion_comunitaria_score,
                       evidencia_urls
                FROM checklist_seguridad_resguardo
                WHERE id_ruta = %s
                """,
                (id_ruta,),
            )
            row = cur.fetchone()
            return dict(row) if row else None

    def upsert_checklist(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO checklist_seguridad_resguardo (
                    id_ruta, nivel_alerta_estatal, tiene_patio_nocturno,
                    tiene_muros_perimetrales, tiene_iluminacion,
                    tiene_camaras_perimetrales, vigilancia_confirmada,
                    apropiacion_comunitaria_score, evidencia_urls, actualizado_por
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s)
                ON CONFLICT (id_ruta) DO UPDATE SET
                    nivel_alerta_estatal = EXCLUDED.nivel_alerta_estatal,
                    tiene_patio_nocturno = EXCLUDED.tiene_patio_nocturno,
                    tiene_muros_perimetrales = EXCLUDED.tiene_muros_perimetrales,
                    tiene_iluminacion = EXCLUDED.tiene_iluminacion,
                    tiene_camaras_perimetrales = EXCLUDED.tiene_camaras_perimetrales,
                    vigilancia_confirmada = EXCLUDED.vigilancia_confirmada,
                    apropiacion_comunitaria_score = EXCLUDED.apropiacion_comunitaria_score,
                    evidencia_urls = EXCLUDED.evidencia_urls,
                    actualizado_por = EXCLUDED.actualizado_por
                RETURNING nivel_alerta_estatal, tiene_patio_nocturno, tiene_muros_perimetrales,
                          tiene_iluminacion, tiene_camaras_perimetrales, vigilancia_confirmada,
                          apropiacion_comunitaria_score::float AS apropiacion_comunitaria_score,
                          evidencia_urls
                """,
                (
                    id_ruta,
                    payload["nivel_alerta_estatal"],
                    payload["tiene_patio_nocturno"],
                    payload["tiene_muros_perimetrales"],
                    payload["tiene_iluminacion"],
                    payload["tiene_camaras_perimetrales"],
                    payload["vigilancia_confirmada"],
                    float(payload["apropiacion_comunitaria_score"]),
                    json.dumps(payload.get("evidencia_urls", [])),
                    user_id,
                ),
            )
            row = dict(cur.fetchone())
            conn.commit()
        self._invalidate_cache()
        return row

    def get_convenio(self, id_ruta: UUID) -> dict[str, Any] | None:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT entidad_educativa, estatus_convenio_educativo,
                       permiso_municipal_estatus, aliados_locales_vinculados,
                       fecha_vigencia, documento_url
                FROM convenio_institucional
                WHERE id_ruta = %s
                """,
                (id_ruta,),
            )
            row = cur.fetchone()
            return dict(row) if row else None

    def upsert_convenio(self, id_ruta: UUID, payload: dict[str, Any], user_id: UUID) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO convenio_institucional (
                    id_ruta, entidad_educativa, estatus_convenio_educativo,
                    permiso_municipal_estatus, aliados_locales_vinculados,
                    fecha_vigencia, documento_url, actualizado_por
                )
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s)
                ON CONFLICT (id_ruta) DO UPDATE SET
                    entidad_educativa = EXCLUDED.entidad_educativa,
                    estatus_convenio_educativo = EXCLUDED.estatus_convenio_educativo,
                    permiso_municipal_estatus = EXCLUDED.permiso_municipal_estatus,
                    aliados_locales_vinculados = EXCLUDED.aliados_locales_vinculados,
                    fecha_vigencia = EXCLUDED.fecha_vigencia,
                    documento_url = EXCLUDED.documento_url,
                    actualizado_por = EXCLUDED.actualizado_por
                RETURNING entidad_educativa, estatus_convenio_educativo,
                          permiso_municipal_estatus, aliados_locales_vinculados,
                          fecha_vigencia, documento_url
                """,
                (
                    id_ruta,
                    payload["entidad_educativa"],
                    payload["estatus_convenio_educativo"],
                    payload["permiso_municipal_estatus"],
                    json.dumps(payload.get("aliados_locales_vinculados", [])),
                    payload.get("fecha_vigencia"),
                    payload.get("documento_url"),
                    user_id,
                ),
            )
            row = dict(cur.fetchone())
            conn.commit()
        self._invalidate_cache()
        return row

    def get_latest_evaluation(self, id_ruta: UUID) -> dict[str, Any] | None:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT e.id_evaluacion, e.id_ruta,
                       e.score_seguridad::float AS score_seguridad,
                       e.score_soporte_tecnico::float AS score_soporte_tecnico,
                       e.score_institucional::float AS score_institucional,
                       e.score_factores_externos::float AS score_factores_externos,
                       COALESCE(r.puntaje_global, 0)::float AS puntaje_global,
                       e.pesos_config, e.tiene_veto_activo, e.detalle_veto,
                       e.semaforo, e.evaluado_por, e.fecha_evaluacion
                FROM evaluacion_triangulo e
                JOIN ruta_candidata r ON r.id_ruta = e.id_ruta
                WHERE e.id_ruta = %s
                ORDER BY e.fecha_evaluacion DESC
                LIMIT 1
                """,
                (id_ruta,),
            )
            row = cur.fetchone()
            return dict(row) if row else None

    def save_evaluation(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO evaluacion_triangulo (
                    id_ruta, score_seguridad, score_soporte_tecnico,
                    score_institucional, score_factores_externos,
                    pesos_config, tiene_veto_activo, detalle_veto,
                    semaforo, evaluado_por
                )
                VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s, %s::jsonb, %s, %s)
                RETURNING id_evaluacion, fecha_evaluacion
                """,
                (
                    payload["id_ruta"],
                    payload["score_seguridad"],
                    payload["score_soporte_tecnico"],
                    payload["score_institucional"],
                    payload["score_factores_externos"],
                    json.dumps(payload["pesos_config"]),
                    payload["tiene_veto_activo"],
                    json.dumps(payload["detalle_veto"]),
                    payload["semaforo"],
                    payload["evaluado_por"],
                ),
            )
            ev_meta = cur.fetchone()
            cur.execute(
                "UPDATE ruta_candidata SET puntaje_global = %s WHERE id_ruta = %s",
                (payload["puntaje_global"], payload["id_ruta"]),
            )
            conn.commit()
        self._invalidate_cache()
        res = deepcopy(payload)
        res["id_evaluacion"] = ev_meta["id_evaluacion"]
        res["fecha_evaluacion"] = ev_meta["fecha_evaluacion"]
        return res

    @staticmethod
    def _normalize_unit_row(row: dict[str, Any]) -> dict[str, Any]:
        u = dict(row)
        tel = u.get("ultima_telemetria")
        if isinstance(tel, dict):
            if tel.get("temperatura_motor_c") is not None:
                tel["temperatura_motor_c"] = float(tel["temperatura_motor_c"])
            if tel.get("consumo_combustible_km_l") is not None:
                tel["consumo_combustible_km_l"] = float(tel["consumo_combustible_km_l"])
        pred = u.get("ultima_prediccion")
        if isinstance(pred, dict) and pred.get("probabilidad_falla") is not None:
            pred["probabilidad_falla"] = float(pred["probabilidad_falla"])
        return u

    _UNITS_LATERAL_SQL = """
        SELECT uf.id_unidad, uf.numero_economico, uf.tipo_unidad, uf.anio_modelo,
               uf.kilometraje_actual, uf.horas_operacion_total, uf.estatus_disponibilidad,
               t.ultima_telemetria,
               p.ultima_prediccion
        FROM unidad_flota uf
        LEFT JOIN LATERAL (
            SELECT jsonb_build_object(
                'id_lectura', to_t.id_lectura,
                'id_unidad', to_t.id_unidad,
                'fecha_lectura', to_t.fecha_lectura,
                'temperatura_motor_c', to_t.temperatura_motor_c::float,
                'consumo_combustible_km_l', to_t.consumo_combustible_km_l::float,
                'codigos_dtc_obd', to_t.codigos_dtc_obd,
                'dias_desde_ultimo_mantenimiento', to_t.dias_desde_ultimo_mantenimiento,
                'fallas_previas_12m', to_t.fallas_previas_12m
            ) AS ultima_telemetria
            FROM telemetria_obd to_t
            WHERE to_t.id_unidad = uf.id_unidad
            ORDER BY to_t.fecha_lectura DESC
            LIMIT 1
        ) t ON true
        LEFT JOIN LATERAL (
            SELECT jsonb_build_object(
                'id_prediccion', pf.id_prediccion,
                'id_unidad', pf.id_unidad,
                'probabilidad_falla', pf.probabilidad_falla::float,
                'nivel_riesgo', pf.nivel_riesgo,
                'componentes_criticos', pf.componentes_criticos,
                'factores_explicativos_shap', pf.factores_explicativos_shap,
                'recomendaciones_mantenimiento', pf.recomendaciones_mantenimiento,
                'fecha_prediccion', pf.fecha_prediccion
            ) AS ultima_prediccion
            FROM prediccion_fleetpredict pf
            WHERE pf.id_unidad = uf.id_unidad
            ORDER BY pf.fecha_prediccion DESC
            LIMIT 1
        ) p ON true
    """

    def list_units(self) -> list[dict[str, Any]]:
        cached = self._cache_get("list_units")
        if cached is not None:
            return cached
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(f"{self._UNITS_LATERAL_SQL} ORDER BY uf.numero_economico ASC")
            rows = [self._normalize_unit_row(r) for r in cur.fetchall()]
        self._cache_set("list_units", rows)
        return rows

    def get_unit(self, id_unidad: UUID) -> dict[str, Any] | None:
        cache_key = f"unit:{id_unidad}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(f"{self._UNITS_LATERAL_SQL} WHERE uf.id_unidad = %s", (id_unidad,))
            row = cur.fetchone()
        if not row:
            return None
        normalized = self._normalize_unit_row(row)
        self._cache_set(cache_key, normalized)
        return normalized

    def update_unit_fields(self, id_unidad: UUID, fields: dict[str, Any]) -> dict[str, Any]:
        allowed = {"kilometraje_actual", "horas_operacion_total", "estatus_disponibilidad"}
        filtered = {k: v for k, v in fields.items() if k in allowed}
        if filtered:
            set_clause = ", ".join(f"{col} = %s" for col in filtered)
            values = list(filtered.values()) + [id_unidad]
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(f"UPDATE unidad_flota SET {set_clause} WHERE id_unidad = %s", values)
                conn.commit()
            self._invalidate_cache()
        return self.get_unit(id_unidad)  # type: ignore[return-value]

    def get_latest_telemetry(self, id_unidad: UUID) -> dict[str, Any] | None:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT id_lectura, id_unidad, fecha_lectura,
                       temperatura_motor_c::float AS temperatura_motor_c,
                       consumo_combustible_km_l::float AS consumo_combustible_km_l,
                       codigos_dtc_obd, dias_desde_ultimo_mantenimiento, fallas_previas_12m
                FROM telemetria_obd
                WHERE id_unidad = %s
                ORDER BY fecha_lectura DESC
                LIMIT 1
                """,
                (id_unidad,),
            )
            row = cur.fetchone()
            return dict(row) if row else None

    def save_telemetry(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO telemetria_obd (
                    id_unidad, temperatura_motor_c, consumo_combustible_km_l,
                    codigos_dtc_obd, dias_desde_ultimo_mantenimiento, fallas_previas_12m
                )
                VALUES (%s, %s, %s, %s::jsonb, %s, %s)
                RETURNING id_lectura, id_unidad, fecha_lectura,
                          temperatura_motor_c::float AS temperatura_motor_c,
                          consumo_combustible_km_l::float AS consumo_combustible_km_l,
                          codigos_dtc_obd, dias_desde_ultimo_mantenimiento, fallas_previas_12m
                """,
                (
                    id_unidad,
                    payload["temperatura_motor_c"],
                    payload["consumo_combustible_km_l"],
                    json.dumps(payload.get("codigos_dtc_obd", [])),
                    payload["dias_desde_ultimo_mantenimiento"],
                    payload["fallas_previas_12m"],
                ),
            )
            row = dict(cur.fetchone())
            conn.commit()
        self._invalidate_cache()
        return row

    def get_latest_prediction(self, id_unidad: UUID) -> dict[str, Any] | None:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT id_prediccion, id_unidad,
                       probabilidad_falla::float AS probabilidad_falla,
                       nivel_riesgo, componentes_criticos,
                       factores_explicativos_shap, recomendaciones_mantenimiento, fecha_prediccion
                FROM prediccion_fleetpredict
                WHERE id_unidad = %s
                ORDER BY fecha_prediccion DESC
                LIMIT 1
                """,
                (id_unidad,),
            )
            row = cur.fetchone()
            return dict(row) if row else None

    def save_prediction(self, id_unidad: UUID, payload: dict[str, Any]) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO prediccion_fleetpredict (
                    id_unidad, probabilidad_falla, nivel_riesgo,
                    componentes_criticos, factores_explicativos_shap, recomendaciones_mantenimiento
                )
                VALUES (%s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb)
                RETURNING id_prediccion, id_unidad,
                          probabilidad_falla::float AS probabilidad_falla,
                          nivel_riesgo, componentes_criticos,
                          factores_explicativos_shap, recomendaciones_mantenimiento, fecha_prediccion
                """,
                (
                    id_unidad,
                    payload["probabilidad_falla"],
                    payload["nivel_riesgo"],
                    json.dumps(payload["componentes_criticos"]),
                    json.dumps(payload["factores_explicativos_shap"]),
                    json.dumps(payload["recomendaciones_mantenimiento"]),
                ),
            )
            row = dict(cur.fetchone())
            conn.commit()
        self._invalidate_cache()
        return row

    def get_routes_by_assigned_unit(self, id_unidad: UUID) -> list[dict[str, Any]]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.*, r.created_at
                FROM vw_resumen_rutas_viabilidad v
                JOIN ruta_candidata r ON r.id_ruta = v.id_ruta
                WHERE v.id_unidad_preasignada = %s
                """,
                (id_unidad,),
            )
            return [self._normalize_route_row(dict(r)) for r in cur.fetchall()]

    def get_audit_log(self, id_ruta: UUID) -> list[dict[str, Any]]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT b.*, u.nombre_completo AS usuario_nombre
                FROM bitacora_decision b
                LEFT JOIN perfil_usuario u ON u.id_usuario = b.usuario_responsable
                WHERE b.id_ruta = %s
                ORDER BY b."timestamp" DESC
                """,
                (id_ruta,),
            )
            return [dict(r) for r in cur.fetchall()]

    def append_audit_log(self, entry: dict[str, Any]) -> dict[str, Any]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO bitacora_decision (
                    id_ruta, id_unidad_asignada, estado_anterior, estado_nuevo,
                    motivo_categoria, justificacion_detalle, snapshot_puntajes,
                    usuario_responsable, handoff_traxi_enviado, folio_handoff_traxi
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s)
                RETURNING *
                """,
                (
                    entry["id_ruta"],
                    entry.get("id_unidad_asignada"),
                    entry.get("estado_anterior"),
                    entry["estado_nuevo"],
                    entry["motivo_categoria"],
                    entry["justificacion_detalle"],
                    json.dumps(entry["snapshot_puntajes"]),
                    entry["usuario_responsable"],
                    bool(entry.get("handoff_traxi_enviado", False)),
                    entry.get("folio_handoff_traxi"),
                ),
            )
            row = dict(cur.fetchone())
            cur.execute(
                "SELECT nombre_completo FROM perfil_usuario WHERE id_usuario = %s",
                (entry["usuario_responsable"],),
            )
            user_row = cur.fetchone()
            row["usuario_nombre"] = user_row["nombre_completo"] if user_row else None
            conn.commit()
        self._invalidate_cache()
        return row

    def enforce_expiry_90_days(self, actor_id: UUID) -> list[dict[str, Any]]:
        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                "SELECT id_ruta, nombre, dias_transcurridos, estado_anterior FROM fn_aplicar_vigencia_90_dias(%s)",
                (actor_id,),
            )
            rows = [dict(r) for r in cur.fetchall()]
            conn.commit()
        if rows:
            self._invalidate_cache()
        return rows

    def get_route_bundle(
        self, id_ruta: UUID, use_osrm: bool = False
    ) -> dict[str, Any] | None:
        cache_key = f"bundle:{id_ruta}:{int(use_osrm)}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.*, r.created_at
                FROM vw_resumen_rutas_viabilidad v
                JOIN ruta_candidata r ON r.id_ruta = v.id_ruta
                WHERE v.id_ruta = %s
                """,
                (id_ruta,),
            )
            route_row = cur.fetchone()
            if not route_row:
                return None
            route = self._normalize_route_row(dict(route_row))

            cur.execute(
                """
                SELECT nivel_alerta_estatal, tiene_patio_nocturno, tiene_muros_perimetrales,
                       tiene_iluminacion, tiene_camaras_perimetrales, vigilancia_confirmada,
                       apropiacion_comunitaria_score::float AS apropiacion_comunitaria_score,
                       evidencia_urls
                FROM checklist_seguridad_resguardo
                WHERE id_ruta = %s
                """,
                (id_ruta,),
            )
            cl_row = cur.fetchone()
            checklist = dict(cl_row) if cl_row else None

            cur.execute(
                """
                SELECT entidad_educativa, estatus_convenio_educativo,
                       permiso_municipal_estatus, aliados_locales_vinculados,
                       fecha_vigencia, documento_url
                FROM convenio_institucional
                WHERE id_ruta = %s
                """,
                (id_ruta,),
            )
            cv_row = cur.fetchone()
            convenio = dict(cv_row) if cv_row else None

            cur.execute(
                """
                SELECT id_evaluacion, id_ruta,
                       score_seguridad::float AS score_seguridad,
                       score_soporte_tecnico::float AS score_soporte_tecnico,
                       score_institucional::float AS score_institucional,
                       score_factores_externos::float AS score_factores_externos,
                       COALESCE(%s, 0)::float AS puntaje_global,
                       pesos_config, tiene_veto_activo, detalle_veto,
                       semaforo, evaluado_por, fecha_evaluacion
                FROM evaluacion_triangulo
                WHERE id_ruta = %s
                ORDER BY fecha_evaluacion DESC
                LIMIT 1
                """,
                (route.get("puntaje_global"), id_ruta),
            )
            ev_row = cur.fetchone()
            evaluation = dict(ev_row) if ev_row else None

            cur.execute(
                """
                SELECT id_aliado, nombre, tipo,
                       radio_cobertura_km::float AS radio_cobertura_km,
                       distancia_geodesica_km::float AS distancia_geodesica_km,
                       distancia_vial_estimada_km::float AS distancia_vial_estimada_km,
                       dentro_de_cobertura, latitud, longitud, contacto
                FROM fn_aliados_mas_cercanos(%s, %s, %s)
                """,
                (id_ruta, 3, False),
            )
            ally_rows = [dict(r) for r in cur.fetchall()]

        nearest_allies = self._enrich_nearest_allies_rows(
            float(route["latitud"]), float(route["longitud"]), ally_rows, use_osrm
        )
        bundle = {
            "route": route,
            "checklist": checklist,
            "convenio": convenio,
            "evaluation": evaluation,
            "nearest_allies": nearest_allies,
        }
        self._cache_set(cache_key, bundle)
        return bundle

    def get_routes_for_comparison(self, ids: list[UUID]) -> list[dict[str, Any]]:
        cache_key = "compare:" + ",".join(str(x) for x in ids)
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.id_ruta, v.nombre, v.estado, v.tipo_operacion, v.estatus_flujo,
                       v.puntaje_global, v.score_seguridad, v.score_soporte_tecnico,
                       v.score_institucional, v.semaforo, v.tiene_veto_activo,
                       v.distancia_soporte_mecanico_km, v.poblacion_objetivo,
                       v.rezago_educativo_pct, v.unidad_numero_economico,
                       v.unidad_nivel_riesgo, v.unidad_probabilidad_falla
                FROM vw_resumen_rutas_viabilidad v
                WHERE v.id_ruta = ANY(%s)
                """,
                (ids,),
            )
            rows_by_id = {r["id_ruta"]: self._normalize_route_row(dict(r)) for r in cur.fetchall()}

        ordered: list[dict[str, Any]] = []
        for rid in ids:
            row = rows_by_id.get(rid)
            if not row:
                raise KeyError(f"Ruta {rid} no encontrada.")
            ordered.append(row)

        self._cache_set(cache_key, ordered)
        return ordered

    def get_dashboard_snapshot(self) -> dict[str, Any]:
        cached = self._cache_get("dashboard_snapshot")
        if cached is not None:
            return cached

        with self._pool.connection() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT v.*, r.created_at
                FROM vw_resumen_rutas_viabilidad v
                JOIN ruta_candidata r ON r.id_ruta = v.id_ruta
                ORDER BY r.created_at DESC
                """
            )
            routes = [self._normalize_route_row(dict(r)) for r in cur.fetchall()]

            cur.execute(
                """
                SELECT pf.nivel_riesgo, COUNT(*)::int AS total
                FROM unidad_flota uf
                LEFT JOIN LATERAL (
                    SELECT p.nivel_riesgo
                    FROM prediccion_fleetpredict p
                    WHERE p.id_unidad = uf.id_unidad
                    ORDER BY p.fecha_prediccion DESC
                    LIMIT 1
                ) pf ON true
                GROUP BY pf.nivel_riesgo
                """
            )
            fleet_health: dict[str, int] = {"Bajo": 0, "Medio": 0, "Alto": 0, "Critico": 0}
            for row in cur.fetchall():
                risk = row.get("nivel_riesgo")
                if risk:
                    fleet_health[str(risk)] = int(row["total"])

        snapshot = {"routes": routes, "fleet_health": fleet_health}
        self._cache_set("list_routes", routes)
        self._cache_set("dashboard_snapshot", snapshot)
        return snapshot


_repo_instance: DataRepository | None = None


def get_repository() -> DataRepository:
    """Retorna singleton del repositorio segun configuracion (Postgres/PostGIS o Memoria)."""
    global _repo_instance
    if _repo_instance is not None:
        return _repo_instance

    settings = get_settings()
    if settings.storage_mode == "memory":
        _repo_instance = InMemoryRepository()
        return _repo_instance

    if settings.database_url:
        try:
            pg_repo = PostgresRepository(settings.database_url)
            with pg_repo._pool.connection() as conn, conn.cursor() as cur:
                cur.execute("SELECT 1")
            _repo_instance = pg_repo
            return _repo_instance
        except Exception:
            if settings.storage_mode == "postgres":
                raise

    _repo_instance = InMemoryRepository()
    return _repo_instance


def set_repository_override(repo: DataRepository | None) -> None:
    """Permite inyectar un repositorio limpio en pruebas pytest."""
    global _repo_instance
    if _repo_instance is not None and _repo_instance is not repo:
        _repo_instance.close()
    _repo_instance = repo
