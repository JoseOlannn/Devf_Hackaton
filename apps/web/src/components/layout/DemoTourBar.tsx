"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Presentation, X } from "lucide-react";

import { useRole } from "@/context/RoleContext";
import { cn } from "@/lib/utils";
import type { RolSistema } from "@/types/api";

interface DemoStep {
  id: string;
  label: string;
  href: string;
  matchPath: string;
  role: RolSistema;
  hint: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    id: "roi",
    label: "1. Visión & ROI",
    href: "/",
    matchPath: "/",
    role: "direccion_comite",
    hint: "Cartera, ahorro preventivo y cumplimiento global",
  },
  {
    id: "rn01",
    label: "2. Veto RN-01",
    href: "/triangulo?ruta=66666666-6666-4666-8666-666666666602",
    matchPath: "/triangulo",
    role: "responsable_seguridad",
    hint: "Sierra Alta: score 81.4 pero Veto Rojo por falta de patio en alerta Alto",
  },
  {
    id: "rn02",
    label: "3. IA + RN-02",
    href: "/fleetpredict",
    matchPath: "/fleetpredict",
    role: "gestor_flota",
    hint: "XGBoost + SHAP, simulador What-If en vivo y bloqueo > 50 km",
  },
  {
    id: "rn04",
    label: "4. Vigencia RN-04",
    href: "/gobernanza",
    matchPath: "/gobernanza",
    role: "direccion_comite",
    hint: "Comparador <= 4 rutas, caducidad 90 días y bitácora inmutable RN-03",
  },
  {
    id: "handoff",
    label: "5. Handoff + PDF",
    href: "/handoff?ruta=66666666-6666-4666-8666-666666666601",
    matchPath: "/handoff",
    role: "direccion_comite",
    hint: "Ruta 27 certificada hacia Traxi Business / Audit + Ficha PDF",
  },
];

export function DemoTourBar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { setActiveRole } = useRole();

  if (!open) return null;

  const activeStep =
    DEMO_STEPS.find((s) =>
      s.matchPath === "/" ? pathname === "/" : pathname.startsWith(s.matchPath)
    ) ?? DEMO_STEPS[0];

  const handleGo = (step: DemoStep) => {
    setActiveRole(step.role);
    router.push(step.href);
  };

  return (
    <div
      role="region"
      aria-label="Tour Demo Jurado 60s"
      className="glass-bar fixed bottom-4 left-1/2 z-40 flex w-[95vw] max-w-4xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 print:hidden sm:rounded-full"
    >
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F4FF] text-[#0062CC]">
          <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="hidden text-xs font-semibold text-traxion-ink md:inline">
          Guion 60s:
        </span>
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-center gap-1">
        {DEMO_STEPS.map((step) => {
          const isCurrent = step.id === activeStep.id;
          return (
            <button
              key={step.id}
              type="button"
              title={step.hint}
              onClick={() => handleGo(step)}
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-medium transition-all",
                isCurrent
                  ? "bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] font-semibold text-white shadow-sm"
                  : "bg-white/60 text-traxion-muted hover:bg-white hover:text-traxion-ink"
              )}
            >
              {step.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar guía de demo"
        className="rounded-full p-1.5 text-traxion-muted hover:bg-slate-200/60 hover:text-traxion-ink"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
