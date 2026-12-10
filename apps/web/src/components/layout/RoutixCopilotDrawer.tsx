"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, Send, Sparkles, User, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRole, ROLE_CATALOG } from "@/context/RoleContext";
import { useToast } from "@/context/ToastContext";
import { askRoutixCopilot, fetchCopilotStatus } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CopilotAction, CopilotStatusResponse, RolSistema } from "@/types/api";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: "gemini" | "deterministic";
  model?: string;
  latencyMs?: number;
  highlights?: string[];
  actions?: CopilotAction[];
}

const SUGGESTIONS = [
  "¿Por qué está bloqueada Ruta Sierra Alta?",
  "¿Qué unidad asignar a Costa Remota (RN-02)?",
  "Resumen de ROI y ahorro anual",
  "¿Qué rutas caducaron por RN-04?",
  "Generar pitch de 30s con datos reales",
];

interface RoutixCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function RoutixCopilotDrawer({ open, onClose }: RoutixCopilotDrawerProps) {
  const router = useRouter();
  const { activeRole, setActiveRole } = useRole();
  const { toast } = useToast();

  const [status, setStatus] = useState<CopilotStatusResponse | null>(null);
  const [input, setInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: "welcome",
      role: "assistant",
      mode: "deterministic",
      content:
        "Hola, soy Routix Copilot. Estoy conectado en vivo a las rutas, reglas RN-01 a RN-06 y métricas FleetPredict. Pregúntame lo que necesites o usa un atajo rápido.",
      highlights: [
        "Respaldo instantáneo sobre datos reales (< 50 ms)",
        "Integración automática con Gemini API al configurar GEMINI_API_KEY",
      ],
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchCopilotStatus(activeRole)
      .then(setStatus)
      .catch(() => {});
  }, [open, activeRole]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, asking]);

  if (!open) return null;

  const sendQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || asking) return;

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextHistory = messages
      .filter((m) => m.id !== "welcome")
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setAsking(true);

    try {
      const res = await askRoutixCopilot(
        { question: trimmed, history: nextHistory },
        activeRole
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.answer,
          mode: res.mode,
          model: res.model,
          latencyMs: res.latency_ms,
          highlights: res.highlights,
          actions: res.actions,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          mode: "deterministic",
          content:
            "No pude consultar FastAPI en este instante. Verifica que el backend esté activo en :8000.",
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleAction = (action: CopilotAction) => {
    if (
      action.role_hint &&
      ROLE_CATALOG.some((r) => r.rol === action.role_hint)
    ) {
      const meta = ROLE_CATALOG.find((r) => r.rol === action.role_hint)!;
      setActiveRole(action.role_hint as RolSistema);
      toast({
        title: `Rol cambiado a ${meta.etiqueta}`,
        description: "Permisos RBAC ajustados para esta acción.",
        variant: "info",
      });
    }
    onClose();
    router.push(action.href);
  };

  return (
    <div className="fixed inset-0 z-[65] flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label="Routix Copilot">
      <div
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside className="glass-modal animate-slide-in-right relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/90">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0A9CFF] to-[#00C47E] text-white shadow-glass-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-traxion-ink">
                Routix Copilot
              </h2>
              <div className="flex items-center gap-1.5">
                <Badge variant={status?.gemini_configured ? "success" : "navy"} className="text-[10px]">
                  {status?.gemini_configured
                    ? `Gemini activo (${status.model})`
                    : "Motor Local · Listo para Gemini"}
                </Badge>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-traxion-muted hover:bg-slate-200/60 hover:text-traxion-ink"
            aria-label="Cerrar Routix Copilot"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* One-Click Jury Prompt Chips */}
        <div className="border-b border-slate-200/50 bg-white/40 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-traxion-muted">
            Consultas rápidas para el jurado
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendQuestion(s)}
                disabled={asking}
                className="rounded-full border border-white/90 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-traxion-ink shadow-glass-sm transition hover:border-[#0088FF]/40 hover:bg-[#E8F4FF] hover:text-[#0062CC]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Messages Feed */}
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex gap-2.5",
                m.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {m.role === "assistant" && (
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F4FF] text-[#0062CC]">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              )}

              <div
                className={cn(
                  "max-w-[85%] space-y-2 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  m.role === "user"
                    ? "bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] text-white shadow-glass-sm"
                    : "border border-white/90 bg-white/85 text-traxion-ink shadow-glass-sm"
                )}
              >
                <p className="whitespace-pre-line">{m.content}</p>

                {m.highlights && m.highlights.length > 0 && (
                  <ul className="space-y-1 rounded-xl bg-slate-50/90 px-2.5 py-2 text-[11px] text-traxion-ink">
                    {m.highlights.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                )}

                {m.actions && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {m.actions.map((act, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAction(act)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#0088FF]/30 bg-[#E8F4FF]/90 px-2.5 py-1 text-[11px] font-semibold text-[#005BB5] transition hover:bg-[#007AFF] hover:text-white"
                      >
                        {act.label}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                {m.role === "assistant" && m.model && (
                  <p className="font-mono text-[10px] text-traxion-muted">
                    {m.mode === "gemini" ? "Gemini" : "Motor en vivo"} · {m.model}
                    {m.latencyMs ? ` · ${m.latencyMs.toFixed(0)} ms` : ""}
                  </p>
                )}
              </div>

              {m.role === "user" && (
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {asking && (
            <div className="flex items-center gap-2 text-xs text-traxion-muted">
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#0088FF]" />
              <span>Consultando datos operativos...</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200/60 bg-white/75 p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta por rutas, unidades, RN-01..RN-06 o ROI..."
            className="h-10 flex-1 rounded-full border border-slate-200/80 bg-white/90 px-4 text-xs text-traxion-ink placeholder:text-traxion-muted focus:border-[#0088FF] focus:outline-none"
          />
          <Button type="submit" size="sm" disabled={asking || input.trim().length < 2}>
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>
      </aside>
    </div>
  );
}
