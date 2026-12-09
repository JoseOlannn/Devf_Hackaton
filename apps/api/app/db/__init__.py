"""Capa de persistencia dual (PostgreSQL+PostGIS y respaldo en memoria)."""

from .repository import DataRepository, PostgresRepository, InMemoryRepository, get_repository

__all__ = ["DataRepository", "PostgresRepository", "InMemoryRepository", "get_repository"]
