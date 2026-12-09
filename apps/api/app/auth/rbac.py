"""RBAC para los 5 perfiles del SRS con soporte para cuentas demo y JWT Supabase."""

import base64
import hashlib
import hmac
import json
from typing import Callable
from uuid import UUID

from fastapi import Depends, Header, HTTPException, status

from app.config import get_settings
from app.schemas.common import RolSistema, UserContext

DEMO_USERS_BY_ROLE: dict[RolSistema, UserContext] = {
    RolSistema.planeador_rutas: UserContext(
        id_usuario=UUID("11111111-1111-4111-8111-111111111101"),
        email="planeador@traxion.demo",
        nombre_completo="Sofia Mendoza (Planeador de Rutas)",
        rol=RolSistema.planeador_rutas,
    ),
    RolSistema.responsable_seguridad: UserContext(
        id_usuario=UUID("11111111-1111-4111-8111-111111111102"),
        email="seguridad@traxion.demo",
        nombre_completo="Carlos Herrera (Responsable de Seguridad)",
        rol=RolSistema.responsable_seguridad,
    ),
    RolSistema.gestor_flota: UserContext(
        id_usuario=UUID("11111111-1111-4111-8111-111111111103"),
        email="flota@traxion.demo",
        nombre_completo="Alejandro Vega (Gestor de Flota)",
        rol=RolSistema.gestor_flota,
    ),
    RolSistema.enlace_institucional: UserContext(
        id_usuario=UUID("11111111-1111-4111-8111-111111111104"),
        email="enlace@traxion.demo",
        nombre_completo="Mariana Torres (Enlace Institucional)",
        rol=RolSistema.enlace_institucional,
    ),
    RolSistema.direccion_comite: UserContext(
        id_usuario=UUID("11111111-1111-4111-8111-111111111105"),
        email="direccion@traxion.demo",
        nombre_completo="Roberto Salinas (Direccion / Comite)",
        rol=RolSistema.direccion_comite,
    ),
}


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def _decode_jwt_claims(token: str, secret: str | None) -> dict:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token Bearer con formato invalido.",
        )

    header_raw, payload_raw, sig_raw = parts
    if secret:
        signing_input = f"{header_raw}.{payload_raw}".encode("utf-8")
        expected_sig = hmac.new(
            secret.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        provided_sig = _b64url_decode(sig_raw)
        if not hmac.compare_digest(expected_sig, provided_sig):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Firma JWT invalida.",
            )

    try:
        return json.loads(_b64url_decode(payload_raw).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No se pudieron decodificar los claims JWT.",
        ) from exc


def get_current_user(
    x_demo_role: str | None = Header(default=None, alias="X-Demo-Role"),
    x_demo_user_id: str | None = Header(default=None, alias="X-Demo-User-Id"),
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> UserContext:
    """Resuelve el usuario autenticado a partir de JWT o encabezado demo RBAC."""
    settings = get_settings()

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        claims = _decode_jwt_claims(token, settings.supabase_jwt_secret)
        raw_role = claims.get("rol") or claims.get("app_metadata", {}).get("rol")
        if not raw_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="El token JWT no contiene un rol RBAC valido en app_metadata.",
            )
        try:
            role = RolSistema(raw_role)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Rol RBAC desconocido: {raw_role}",
            ) from exc

        base_user = DEMO_USERS_BY_ROLE[role]
        sub = claims.get("sub")
        user_id = base_user.id_usuario
        if sub:
            try:
                user_id = UUID(sub)
            except ValueError:
                pass
        return UserContext(
            id_usuario=user_id,
            email=claims.get("email", base_user.email),
            nombre_completo=claims.get("nombre_completo", base_user.nombre_completo),
            rol=role,
        )

    if settings.enable_demo_rbac:
        if x_demo_role:
            try:
                role = RolSistema(x_demo_role.strip())
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Rol demo invalido '{x_demo_role}'.",
                ) from exc
            user = DEMO_USERS_BY_ROLE[role]
            if x_demo_user_id:
                try:
                    return user.model_copy(update={"id_usuario": UUID(x_demo_user_id)})
                except ValueError:
                    pass
            return user

        # Por defecto en modo demo sin cabecera explicita: perfil minimo operativo (planeador_rutas)
        return DEMO_USERS_BY_ROLE[RolSistema.planeador_rutas]

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Se requiere autenticacion Bearer JWT.",
    )


def require_roles(*allowed_roles: RolSistema) -> Callable[[UserContext], UserContext]:
    """Genera dependencia FastAPI que restringe el acceso a los roles permitidos."""

    def _checker(user: UserContext = Depends(get_current_user)) -> UserContext:
        if user.rol not in allowed_roles:
            allowed_names = ", ".join(r.value for r in allowed_roles)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Permiso denegado para rol '{user.rol.value}'. "
                    f"Roles autorizados: {allowed_names}."
                ),
            )
        return user

    return _checker
