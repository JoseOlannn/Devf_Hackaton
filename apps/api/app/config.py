"""Configuración centralizada vía variables de entorno (Pydantic Settings)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Parámetros de ejecución para la API y capa analítica."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(ROOT_DIR / ".env.local")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Routix · TRAXI Pre-Route + FleetPredict API"
    app_version: str = "1.0.0"
    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    storage_mode: Literal["auto", "postgres", "memory"] = Field(
        default="auto", alias="API_STORAGE_MODE"
    )
    osrm_base_url: str = Field(
        default="https://router.project-osrm.org", alias="OSRM_BASE_URL"
    )
    osrm_timeout_seconds: float = Field(default=1.2, alias="OSRM_TIMEOUT_SECONDS")
    road_distance_fallback_factor: float = Field(
        default=1.22, alias="ROAD_DISTANCE_FALLBACK_FACTOR"
    )
    enable_demo_rbac: bool = Field(default=True, alias="ENABLE_DEMO_RBAC")
    supabase_jwt_secret: str | None = Field(default=None, alias="SUPABASE_JWT_SECRET")
    gemini_api_key: str | None = Field(default=None, alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-2.5-flash", alias="GEMINI_MODEL")
    gemini_timeout_seconds: float = Field(default=12.0, alias="GEMINI_TIMEOUT_SECONDS")
    cors_origins: list[str] = Field(
        default=["http://localhost:3000", "http://127.0.0.1:3000"],
        alias="CORS_ORIGINS",
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Retorna instancia cacheada de configuración."""
    return Settings()
