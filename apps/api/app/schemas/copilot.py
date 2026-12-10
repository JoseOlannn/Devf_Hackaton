"""Esquemas Pydantic v2 para Routix Copilot (Gemini + fallback determinístico en vivo)."""

from typing import Literal

from pydantic import BaseModel, Field


class CopilotHistoryItem(BaseModel):
    """Turno previo de conversación para mantener contexto en Gemini."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class CopilotAskRequest(BaseModel):
    """Consulta hacia Routix Copilot con contexto opcional de ruta o unidad."""

    question: str = Field(min_length=2, max_length=600)
    context_route_id: str | None = None
    context_unit_id: str | None = None
    history: list[CopilotHistoryItem] = Field(default_factory=list)


class CopilotAction(BaseModel):
    """Acción directa ejecutable en el frontend desde la respuesta del copiloto."""

    label: str
    href: str
    role_hint: str | None = None


class CopilotAskResponse(BaseModel):
    """Respuesta explicable respaldada por datos reales de rutas y FleetPredict."""

    answer: str
    mode: Literal["gemini", "deterministic"]
    model: str
    highlights: list[str] = Field(default_factory=list)
    actions: list[CopilotAction] = Field(default_factory=list)
    gemini_configured: bool
    latency_ms: float


class CopilotStatusResponse(BaseModel):
    """Estado de disponibilidad del motor de copiloto sin exponer secretos."""

    gemini_configured: bool
    model: str
    active_mode: Literal["gemini", "deterministic"]
