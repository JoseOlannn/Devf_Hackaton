"""Fixtures aisladas de pytest con repositorio en memoria limpio por prueba."""

import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

os.environ["API_STORAGE_MODE"] = "memory"
os.environ["OSRM_BASE_URL"] = ""
os.environ["ENABLE_DEMO_RBAC"] = "true"

from app.config import get_settings
from app.db.repository import InMemoryRepository, set_repository_override
from app.main import app


@pytest.fixture(autouse=True)
def reset_memory_repo() -> Iterator[InMemoryRepository]:
    """Reinicia el estado semilla y la cache de settings antes de cada prueba."""
    get_settings.cache_clear()
    repo = InMemoryRepository()
    set_repository_override(repo)
    yield repo
    set_repository_override(None)


@pytest.fixture()
def client() -> Iterator[TestClient]:
    """Cliente HTTP sincrono contra FastAPI."""
    with TestClient(app) as test_client:
        yield test_client
