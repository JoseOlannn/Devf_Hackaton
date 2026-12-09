"""Endpoints de identidad RBAC y cuentas demo para presentacion."""

from fastapi import APIRouter, Depends

from app.auth.rbac import DEMO_USERS_BY_ROLE, get_current_user
from app.schemas.common import UserContext

router = APIRouter(prefix="/auth", tags=["RBAC & Demo"])


@router.get("/demo-users", response_model=list[UserContext])
def list_demo_users() -> list[UserContext]:
    """Lista las 5 cuentas demo RBAC del SRS."""
    return list(DEMO_USERS_BY_ROLE.values())


@router.get("/me", response_model=UserContext)
def get_me(user: UserContext = Depends(get_current_user)) -> UserContext:
    """Devuelve el usuario y rol RBAC activo en la peticion actual."""
    return user
