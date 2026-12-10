"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Compass,
  FileCheck2,
  LayoutDashboard,
  MapPin,
  Menu,
  Scale,
  Send,
  TriangleAlert,
  X,
} from "lucide-react";

import { checkApiHealth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { RoleSwitcher } from "./RoleSwitcher";

interface NavItem {
  href: string;
  label: string;
  navLabel: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard Ejecutivo",
    navLabel: "Dashboard",
    sublabel: "KPIs en vivo y cartera",
    icon: LayoutDashboard,
  },
  /*{
    href: "/rutas",
    label: "Mód. 1 · Rutas y Mapa GIS",
    navLabel: "Rutas GIS",
    sublabel: "Territorio, 3 aliados y ranking",
    icon: MapPin,
  },*/
  {
    href: "/triangulo",
    label: "Mód. 2 · Triángulo",
    navLabel: "Triángulo",
    sublabel: "Vetos RN-01 y evidencias",
    icon: TriangleAlert,
  },
  {
    href: "/fleetpredict",
    label: "Mód. 3 · FleetPredict IA",
    navLabel: "FleetPredict",
    sublabel: "XGBoost + SHAP y RN-02",
    icon: Activity,
  },
  {
    href: "/gobernanza",
    label: "Mód. 4 · Gobernanza",
    navLabel: "Gobernanza",
    sublabel: "Comparador y bitácora RN-03",
    icon: Scale,
  },
  {
    href: "/handoff",
    label: "Mód. 5 · Handoff TRAXI",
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
    <div className="flex h-full flex-col bg-traxion-navy text-slate-100">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link href="/" className="flex items-center gap-3" onClick={() => setDrawerOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-traxion-emerald text-white shadow-sm">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-white">
              Routix
            </p>
            <p className="font-mono text-[11px] text-emerald-300">
              Planeación de rutas y auditoría
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1 text-slate-300 hover:bg-white/10 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Cerrar menú lateral"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 space-y-1 px-3 py-4">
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
                "group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors",
                isActive
                  ? "bg-traxion-emerald text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">
                    {item.label}
                  </span>
                  {item.phaseBadge && (
                    <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                      {item.phaseBadge}
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    "truncate text-[11px]",
                    isActive ? "text-emerald-100" : "text-slate-400"
                  )}
                >
                  {item.sublabel}
                </p>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 text-xs">
        <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full",
                apiOnline === true
                  ? "bg-emerald-400"
                  : apiOnline === false
                    ? "bg-red-400"
                    : "bg-amber-300"
              )}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-200">
              {apiOnline === true
                ? "FastAPI Conectada"
                : apiOnline === false
                  ? "FastAPI Desconectada"
                  : "Verificando API..."}
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">:8000</span>
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-400">
          <FileCheck2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
          <span>Capa previa · Traxi Business &amp; Audit</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-traxion-canvas">
      {/* Mobile/Tablet Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-traxion-border bg-white/95 px-3 py-2.5 backdrop-blur print:hidden sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="shrink-0 rounded-lg border border-traxion-border p-2 text-traxion-navy hover:bg-slate-50 lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir navegación"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-traxion-emerald text-white">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="hidden sm:block">
              <span className="block font-display text-xs font-bold leading-tight text-traxion-navy">
                Routix
              </span>
              <span className="block font-mono text-[9px] leading-tight text-traxion-emerald">
                Planeación de rutas y auditoría
              </span>
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:flex"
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
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition-colors xl:px-3",
                    isActive
                      ? "bg-traxion-navy text-white shadow-sm"
                      : "text-traxion-muted hover:bg-slate-100 hover:text-traxion-navy"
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
                  ? "FastAPI conectada"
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
              className="flex items-center gap-1.5 rounded-full border border-traxion-border px-2 py-1.5"
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  apiOnline === true
                    ? "bg-emerald-500"
                    : apiOnline === false
                      ? "bg-red-500"
                      : "bg-amber-400"
                )}
              />
              <span className="hidden text-[10px] font-medium text-traxion-muted xl:inline">
                API
              </span>
            </div>
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6">{children}</main>
    </div>
  );
}
