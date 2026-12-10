"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  MapPin,
  Menu,
  Presentation,
  Scale,
  Search,
  Send,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";

import { RoutixLogo } from "@/components/brand/RoutixLogo";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { DemoTourBar } from "@/components/layout/DemoTourBar";
import { RoutixCopilotDrawer } from "@/components/layout/RoutixCopilotDrawer";
import { checkApiHealth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RoleSwitcher } from "./RoleSwitcher";

interface NavItem {
  href: string;
  label: string;
  title: string;
  subtitle: string;
  group: "exploracion" | "certificacion";
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Resumen",
    title: "Resumen Ejecutivo",
    subtitle: "Estado general de rutas, viabilidad logística y salud de flota",
    group: "exploracion",
    icon: LayoutDashboard,
  },
  {
    href: "/rutas",
    label: "Mapa GIS",
    title: "Mapa GIS y Territorio",
    subtitle: "Geolocalización de rutas, aliados cercanos y demanda social",
    group: "exploracion",
    icon: MapPin,
  },
  {
    href: "/triangulo",
    label: "1. Triángulo",
    title: "1. Triángulo No Negociable",
    subtitle: "Seguridad territorial, soporte técnico, convenios INEA y vetos RN-01",
    group: "certificacion",
    icon: TriangleAlert,
  },
  {
    href: "/fleetpredict",
    label: "2. FleetPredict",
    title: "2. FleetPredict IA",
    subtitle: "Predicción de fallas (XGBoost + SHAP) y candado mecánico RN-02",
    group: "certificacion",
    icon: Activity,
  },
  {
    href: "/gobernanza",
    label: "3. Gobernanza",
    title: "3. Gobernanza y Dictamen",
    subtitle: "Comparador multicriterio, vigencia 90 días RN-04 y bitácora RN-03",
    group: "certificacion",
    icon: Scale,
  },
  {
    href: "/handoff",
    label: "4. Handoff TRAXI",
    title: "4. Handoff Digital TRAXI",
    subtitle: "Candado RN-06, payload OpenAPI/GeoJSON y Ficha Técnica PDF",
    group: "certificacion",
    icon: Send,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpotlightOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let active = true;
    const ping = async () => {
      const ok = await checkApiHealth();
      if (active) setApiOnline(ok);
    };
    ping();
    const timer = setInterval(ping, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const currentSection =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  const renderGroup = (
    groupKey: NavItem["group"],
    groupTitle: string,
    isMobile = false
  ) => {
    const items = NAV_ITEMS.filter((item) => item.group === groupKey);
    const compactRail = !isMobile && collapsed;

    return (
      <div className="space-y-1">
        {!compactRail && (
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-traxion-muted/80">
            {groupTitle}
          </p>
        )}
        {items.map((item) => {
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.title}
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "group relative flex h-10 items-center rounded-2xl text-[13px] transition-all duration-200",
                compactRail ? "justify-center px-0" : "gap-3 px-3.5",
                isActive
                  ? "glass-segmented-active font-semibold text-[#0062CC]"
                  : "font-medium text-traxion-muted hover:bg-white/60 hover:text-traxion-ink"
              )}
            >
              {isActive && !compactRail && (
                <span
                  aria-hidden="true"
                  className="absolute left-1.5 h-5 w-1 rounded-full bg-[#0088FF]"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!compactRail && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    );
  };

  const renderSidebarBody = (isMobile = false) => {
    const compactRail = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col">
        <div
          className={cn(
            "flex h-16 items-center border-b border-white/70 px-4",
            compactRail ? "justify-center" : "justify-between"
          )}
        >
          <Link href="/" onClick={() => setDrawerOpen(false)}>
            <RoutixLogo
              size="sm"
              showWordmark={!compactRail}
              subtitle="Planeación y auditoría"
            />
          </Link>
          {isMobile && (
            <button
              type="button"
              className="rounded-full p-2 text-traxion-muted hover:bg-slate-200/50 hover:text-traxion-ink"
              onClick={() => setDrawerOpen(false)}
              aria-label="Cerrar menú lateral"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav
          aria-label={isMobile ? "Navegación móvil" : "Navegación principal"}
          className="flex-1 space-y-5 overflow-y-auto px-3 py-5"
        >
          {renderGroup("exploracion", "Exploración", isMobile)}
          {renderGroup("certificacion", "Certificación", isMobile)}
        </nav>

        <div className="space-y-2 border-t border-white/70 p-3">
          <div
            title={
              apiOnline === true
                ? "FastAPI conectada (:8000)"
                : apiOnline === false
                  ? "FastAPI desconectada (:8000)"
                  : "Verificando FastAPI"
            }
            className={cn(
              "flex h-9 items-center rounded-full border border-white/80 bg-white/70 text-xs backdrop-blur-md",
              compactRail ? "justify-center px-0" : "justify-between px-3"
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  apiOnline === true
                    ? "bg-[#00C47E] shadow-[0_0_8px_rgba(0,196,126,0.65)]"
                    : apiOnline === false
                      ? "bg-[#FF3B30]"
                      : "bg-[#FF9F0A]"
                )}
                aria-hidden="true"
              />
              {!compactRail && (
                <span className="font-medium text-traxion-ink">
                  {apiOnline === true
                    ? "API en línea"
                    : apiOnline === false
                      ? "API sin conexión"
                      : "Conectando..."}
                </span>
              )}
            </div>
            {!compactRail && (
              <span className="font-mono text-[11px] text-traxion-muted">:8000</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDemoOpen((v) => !v)}
            title="Abrir guion interactivo Demo Jurado 60s"
            className={cn(
              "flex h-9 w-full items-center rounded-full border text-xs font-medium transition-all",
              demoOpen
                ? "border-[#0088FF]/40 bg-[#E8F4FF] text-[#005BB5]"
                : "border-white/75 bg-white/60 text-traxion-muted hover:bg-white hover:text-traxion-ink",
              compactRail ? "justify-center" : "gap-2 px-3"
            )}
          >
            <Presentation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!compactRail && <span>Demo Jurado (60s)</span>}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
              className={cn(
                "flex h-9 w-full items-center rounded-full border border-white/75 bg-white/60 text-xs font-medium text-traxion-muted transition-colors hover:bg-white hover:text-traxion-ink",
                compactRail ? "justify-center" : "justify-between px-3"
              )}
            >
              {!compactRail && <span>Contraer menú</span>}
              {compactRail ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Edge-to-Edge Liquid Glass Sidebar */}
      <aside
        className={cn(
          "glass-surface sticky top-0 z-30 hidden h-screen shrink-0 flex-col rounded-none border-y-0 border-l-0 border-r border-white/80 transition-[width] duration-200 print:hidden lg:flex",
          collapsed ? "w-[76px]" : "w-64"
        )}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile/Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="glass-modal relative z-10 w-72 max-w-[85vw] rounded-r-[28px]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Fluid Full-Width Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-white/75 bg-white/65 px-4 backdrop-blur-2xl print:hidden sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-traxion-ink shadow-glass-sm hover:bg-white lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir navegación"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-traxion-ink sm:text-lg">
                {currentSection.title}
              </h1>
              <p className="hidden truncate text-xs text-traxion-muted sm:block">
                {currentSection.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpotlightOpen(true)}
              title="Abrir Spotlight rápido (Ctrl+K)"
              className="hidden h-9 items-center gap-2 rounded-full border border-white/85 bg-white/80 px-3 text-xs font-medium text-traxion-muted shadow-glass-sm transition hover:bg-white hover:text-traxion-ink md:inline-flex"
            >
              <Search className="h-3.5 w-3.5 text-[#0088FF]" aria-hidden="true" />
              <span>Buscar</span>
              <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              title="Abrir Routix Copilot (Asistente IA)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] px-3.5 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(0,122,255,0.28)] transition hover:brightness-105"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Copiloto</span>
            </button>

            <RoleSwitcher />
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <DemoTourBar open={demoOpen} onClose={() => setDemoOpen(false)} />
      <CommandPalette
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        onOpenTour={() => setDemoOpen(true)}
        onOpenCopilot={() => setCopilotOpen(true)}
      />
      <RoutixCopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  );
}
