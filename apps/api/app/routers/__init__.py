"""Routers FastAPI para TRAXI Pre-Route + FleetPredict."""

from . import auth, fleet, governance, handoff, routes, triangle

__all__ = ["auth", "fleet", "governance", "handoff", "routes", "triangle"]
