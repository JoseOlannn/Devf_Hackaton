"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "info" | "warning" | "danger";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

interface ToastItem extends ToastInput {
  id: number;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const variant: ToastVariant = input.variant ?? "info";
    setItems((prev) => [...prev.slice(-2), { ...input, id, variant }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-20 z-[70] flex w-full max-w-sm flex-col gap-2 print:hidden"
      >
        {items.map((item) => {
          const tone =
            item.variant === "success"
              ? "border-emerald-300/80 bg-[#E6FAF2]/95 text-[#065F46]"
              : item.variant === "warning"
                ? "border-amber-300/80 bg-[#FFF7E6]/95 text-[#92400E]"
                : item.variant === "danger"
                  ? "border-red-300/80 bg-[#FEECEF]/95 text-[#991B1B]"
                  : "border-[#0088FF]/30 bg-white/95 text-traxion-ink";

          const Icon =
            item.variant === "success"
              ? CheckCircle2
              : item.variant === "warning"
                ? AlertTriangle
                : item.variant === "danger"
                  ? XCircle
                  : Info;

          return (
            <div
              key={item.id}
              className={cn(
                "animate-fade-up pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs shadow-glass-hover backdrop-blur-xl",
                tone
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[11px] opacity-90">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="rounded-full p-0.5 opacity-70 hover:opacity-100"
                aria-label="Cerrar notificación"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast debe usarse dentro de ToastProvider.");
  }
  return ctx;
}
