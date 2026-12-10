"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FileCheck2,
  LayoutDashboard,
  MapPin,
  Menu,
  Scale,
  Send,
  TriangleAlert,
  X,
} from "lucide-react";

import { RoutixLogo } from "@/components/brand/RoutixLogo";
import { checkApiHealth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RoleSwitcher } from "./RoleSwitcher";

interface NavItem {
  href: string;
  label: string;
  navLabel: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Resumen Ejecutivo",
    navLabel: "Resumen",
    sublabel: "KPIs en vivo y cartera",
    icon: LayoutDashboard,
  },
  {
    href: "/rutas",
    label: "Mapa GIS y Territorio",
    navLabel: "Mapa GIS",
    sublabel: "Territorio, 3 aliados y ranking",
    icon: MapPin,
  },
  {
    href: "/triangulo",
    label: "Triángulo No Negociable",
    navLabel: "Triángulo",
    sublabel: "Vetos RN-01 y evidencias",
    icon: TriangleAlert,
  },
  {
    href: "/fleetpredict",
    label: "FleetPredict IA",
    navLabel: "FleetPredict",
    sublabel: "XGBoost + SHAP y RN-02",
    icon: Activity,
  },
  {
    href: "/gobernanza",
    label: "Gobernanza y Dictamen",
    navLabel: "Gobernanza",
    sublabel: "Comparador y bitácora RN-03",
    icon: Scale,
  },
  {
    href: "/handoff",
    label: "Handoff Digital TRAXI",
    navLabel: "Handoff",
    sublabel: "Candado RN-06 y ficha PDF",
    icon: Send,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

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

  const sidebarContent = (
    <div className="glass-modal flex h-full flex-col rounded-r-[28px] text-traxion-ink">
      <div className="flex items-center justify-between border-b border-slate-200/60 px-5 py-4">
        <Link href="/" onClick={() => setDrawerOpen(false)}>
          <RoutixLogo size="sm" showWordmark />
        </Link>
        <button
          type="button"
          className="rounded-full p-2 text-traxion-muted hover:bg-slate-200/50 hover:text-traxion-ink lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Cerrar menú lateral"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Navegación principal móvil" className="flex-1 space-y-1.5 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-all",
                isActive
                  ? "glass-segmented-active text-[#0062CC]"
                  : "text-traxion-muted hover:bg-white/60 hover:text-traxion-ink"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{item.label}</p>
                <p className="truncate text-[11px] opacity-80">{item.sublabel}</p>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/60 p-4 text-xs">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white/75 px-3 py-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full",
                apiOnline === true
                  ? "bg-[#00C47E]"
                  : apiOnline === false
                    ? "bg-[#FF3B30]"
                    : "bg-[#FF9F0A]"
              )}
              aria-hidden="true"
            />
            <span className="font-medium text-traxion-ink">
              {apiOnline === true
                ? "FastAPI Conectada"
                : apiOnline === false
                  ? "FastAPI Desconectada"
                  : "Verificando API..."}
            </span>
          </div>
          <span className="font-mono text-[11px] text-traxion-muted">:8000</span>
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-traxion-muted">
          <FileCheck2 className="h-3.5 w-3.5 text-[#007A52]" aria-hidden="true" />
          <span>Capa previa · Traxi Business &amp; Audit</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Mobile/Tablet Frosted Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Floating Apple Liquid Glass Top Capsule */}
      <header className="sticky top-3 z-30 mx-3 mt-3 print:hidden sm:mx-6">
        <div className="glass-bar mx-auto flex max-w-[1440px] min-w-0 items-center gap-3 rounded-full px-3 py-2 sm:px-4">
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200/70 bg-white/75 text-traxion-ink hover:bg-white lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir navegación"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link href="/" className="shrink-0">
            <RoutixLogo size="sm" showWordmark />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="glass-segmented mx-auto hidden min-w-0 items-center gap-1 overflow-x-auto rounded-full p-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200",
                    isActive
                      ? "glass-segmented-active font-semibold text-[#0062CC]"
                      : "text-traxion-muted hover:text-traxion-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.navLabel}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div
              title={
                apiOnline === true
                  ? "FastAPI conectada (:8000)"
                  : apiOnline === false
                    ? "FastAPI desconectada"
                    : "Verificando FastAPI"
              }
              aria-label={
                apiOnline === true
                  ? "FastAPI conectada"
                  : apiOnline === false
                    ? "FastAPI desconectada"
                    : "Verificando FastAPI"
              }
              className="flex h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-2.5 backdrop-blur-md"
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  apiOnline === true
                    ? "bg-[#00C47E] shadow-[0_0_8px_rgba(0,196,126,0.65)]"
                    : apiOnline === false
                      ? "bg-[#FF3B30]"
                      : "bg-[#FF9F0A]"
                )}
              />
              <span className="hidden text-xs font-medium text-traxion-muted xl:inline">
                API
              </span>
            </div>
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
