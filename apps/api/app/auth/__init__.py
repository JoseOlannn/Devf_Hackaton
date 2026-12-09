"""Modulo de autenticacion y control de acceso basado en roles (RBAC)."""

from .rbac import DEMO_USERS_BY_ROLE, get_current_user, require_roles

__all__ = ["DEMO_USERS_BY_ROLE", "get_current_user", "require_roles"]
