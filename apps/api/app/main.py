"""Punto de entrada FastAPI para TRAXI Pre-Route + FleetPredict."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db.repository import get_repository
from app.routers import auth, copilot, fleet, governance, handoff, routes, triangle
from app.services.fleet_ml import ensure_model_ready


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Precalienta el modelo XGBoost + SHAP y el pool de conexiones al iniciar."""
    ensure_model_ready()
    repo = get_repository()
    yield
    repo.close()


def create_app() -> FastAPI:
    """Construye y configura la instancia FastAPI."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Plataforma analitica de viabilidad pre-despliegue geoespacial y mantenimiento "
            "predictivo vehicular (XGBoost + SHAP) previa a Traxi Business y Traxi Audit."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/", tags=["Sistema"])
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "status": "ok",
            "docs": "/docs",
            "health": "/health",
            "frontend_url": "http://localhost:3000",
        }

    @app.get("/health", tags=["Sistema"])
    def healthcheck() -> dict[str, str]:
        return {"status": "ok", "service": "traxi-preroute-api", "version": settings.app_version}

    # governance y handoff antes que routes para evitar colision con /routes/{id_ruta}
    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(governance.router, prefix=api_prefix)
    app.include_router(handoff.router, prefix=api_prefix)
    app.include_router(routes.router, prefix=api_prefix)
    app.include_router(triangle.router, prefix=api_prefix)
    app.include_router(fleet.router, prefix=api_prefix)
    app.include_router(copilot.router, prefix=api_prefix)

    return app


app = create_app()
