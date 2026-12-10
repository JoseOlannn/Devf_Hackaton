"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  CornerDownLeft,
  MapPin,
  Presentation,
  Search,
  Shield,
  Sparkles,
  Truck,
} from "lucide-react";

import { ROLE_CATALOG, useRole } from "@/context/RoleContext";
import { useToast } from "@/context/ToastContext";
import { fetchFleetUnits, fetchRoutes } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { FleetUnitDetail, RouteSummary } from "@/types/api";

interface CommandItem {
  id: string;
  category: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenTour: () => void;
  onOpenCopilot: () => void;
}

const MODULE_COMMANDS = [
  { href: "/", label: "Resumen Ejecutivo y ROI", subtitle: "Dashboard principal y cartera de rutas" },
  { href: "/rutas", label: "Mapa GIS y Territorio", subtitle: "Trazado OSRM real, aliados y recomendador" },
  { href: "/triangulo", label: "1. Triángulo No Negociable", subtitle: "Seguridad, convenios INEA y vetos RN-01" },
  { href: "/fleetpredict", label: "2. FleetPredict IA", subtitle: "Gemelo Digital SVG, XGBoost + SHAP y RN-02" },
  { href: "/gobernanza", label: "3. Gobernanza y Dictamen", subtitle: "Comparador <=4 rutas, RN-03 y RN-04" },
  { href: "/handoff", label: "4. Handoff Digital TRAXI", subtitle: "Candado RN-06, payload OpenAPI y PDF" },
];

export function CommandPalette({
  open,
  onClose,
  onOpenTour,
  onOpenCopilot,
}: CommandPaletteProps) {
  const router = useRouter();
  const { activeRole, setActiveRole } = useRole();
  const { toast } = useToast();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [units, setUnits] = useState<FleetUnitDetail[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedIndex(0);
    Promise.all([fetchRoutes(activeRole), fetchFleetUnits(activeRole)])
      .then(([r, u]) => {
        setRoutes(r);
        setUnits(u);
      })
      .catch(() => {});
  }, [open, activeRole]);

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: "act-copilot",
        category: "Acción Rápida",
        label: "Abrir Routix Copilot (Asistente IA)",
        subtitle: "Consulta reglas RN-01..RN-06 y ROI en vivo",
        icon: Sparkles,
        run: () => {
          onClose();
          onOpenCopilot();
        },
      },
      {
        id: "act-tour",
        category: "Acción Rápida",
        label: "Iniciar Demo Jurado (60s)",
        subtitle: "Tour guiado interactivo de 5 pasos",
        icon: Presentation,
        run: () => {
          onClose();
          onOpenTour();
        },
      },
      ...MODULE_COMMANDS.map((m) => ({
        id: `mod-${m.href}`,
        category: "Módulo",
        label: m.label,
        subtitle: m.subtitle,
        icon: Activity,
        run: () => {
          onClose();
          router.push(m.href);
        },
      })),
      ...routes.map((r) => ({
        id: `route-${r.id_ruta}`,
        category: "Ruta Candidata",
        label: r.nombre,
        subtitle: `${r.municipio}, ${r.estado} · ${r.estatus_flujo} · ${r.semaforo ?? "Sin evaluar"}`,
        icon: MapPin,
        run: () => {
          onClose();
          router.push(`/rutas?ruta=${r.id_ruta}`);
        },
      })),
      ...units.map((u) => ({
        id: `unit-${u.id_unidad}`,
        category: "Unidad de Flota",
        label: `${u.numero_economico} (${u.tipo_unidad})`,
        subtitle: `Riesgo ${u.ultima_prediccion?.nivel_riesgo ?? "Pendiente"} · ${u.estatus_disponibilidad}`,
        icon: Truck,
        run: () => {
          onClose();
          router.push(`/fleetpredict?unidad=${u.id_unidad}`);
        },
      })),
      ...ROLE_CATALOG.map((roleMeta) => ({
        id: `role-${roleMeta.rol}`,
        category: "Cambiar Rol RBAC",
        label: `${roleMeta.etiqueta} (${roleMeta.nombre_completo})`,
        subtitle: roleMeta.permisosResumen,
        icon: Shield,
        run: () => {
          setActiveRole(roleMeta.rol);
          toast({
            title: `Rol activo: ${roleMeta.etiqueta}`,
            description: roleMeta.permisosResumen,
            variant: "info",
          });
          onClose();
        },
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          i.subtitle.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, routes, units, router, setActiveRole, toast, onClose, onOpenTour, onOpenCopilot]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, allItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + Math.max(1, allItems.length)) % Math.max(1, allItems.length));
    } else if (e.key === "Enter" && allItems[selectedIndex]) {
      e.preventDefault();
      allItems[selectedIndex].run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-start justify-center px-4 pt-20 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Buscador Spotlight Routix"
    >
      <div className="fixed inset-0 bg-slate-900/25 backdrop-blur-sm" onClick={onClose} />

      <div className="glass-modal animate-fade-up relative z-10 w-full max-w-xl overflow-hidden rounded-[26px]">
        <div className="flex items-center gap-3 border-b border-slate-200/60 px-4 py-3.5">
          <Search className="h-4 w-4 text-[#0088FF]" aria-hidden="true" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Buscar ruta, unidad AM-101, módulo o cambiar rol RBAC..."
            className="flex-1 bg-transparent text-sm text-traxion-ink placeholder:text-traxion-muted focus:outline-none"
          />
          <kbd className="rounded-lg border border-slate-200 bg-white/80 px-2 py-0.5 font-mono text-[10px] text-traxion-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {allItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-traxion-muted">
              Sin coincidencias para &ldquo;{query}&rdquo;.
            </p>
          ) : (
            allItems.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.run}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors",
                    selected ? "bg-[#E8F4FF]/95 text-[#005BB5]" : "hover:bg-white/70"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                        selected ? "bg-[#007AFF] text-white" : "bg-white/90 text-traxion-muted"
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-traxion-ink">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-traxion-muted">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-traxion-muted">
                      {item.category}
                    </span>
                    {selected && <CornerDownLeft className="h-3.5 w-3.5 text-[#007AFF]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
