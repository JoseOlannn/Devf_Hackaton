"use client";

import { ShieldCheck, UserCheck } from "lucide-react";
import { ROLE_CATALOG, useRole } from "@/context/RoleContext";
import type { RolSistema } from "@/types/api";
import { cn } from "@/lib/utils";

export function RoleSwitcher() {
  const { activeRole, currentUser, setActiveRole } = useRole();

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-traxion-border bg-slate-50 px-2.5 py-1 text-xs text-traxion-muted">
        <ShieldCheck className="h-3.5 w-3.5 text-traxion-emerald" aria-hidden="true" />
        <span>{currentUser.permisosResumen}</span>
      </div>

      <label
        htmlFor="rbac-role-selector"
        className="flex items-center gap-1.5 text-xs font-semibold text-traxion-navy"
      >
        <UserCheck className="h-4 w-4 text-traxion-emerald" aria-hidden="true" />
        <span className="hidden sm:inline">Rol RBAC:</span>
      </label>

      <select
        id="rbac-role-selector"
        value={activeRole}
        onChange={(e) => setActiveRole(e.target.value as RolSistema)}
        aria-label="Selector rápido de rol RBAC"
        className={cn(
          "h-9 rounded-lg border px-3 text-xs font-semibold transition-colors focus:outline-none",
          currentUser.badgeColor
        )}
      >
        {ROLE_CATALOG.map((item) => (
          <option key={item.rol} value={item.rol} className="bg-white text-slate-900">
            {item.etiqueta} — {item.nombre_completo}
          </option>
        ))}
      </select>
    </div>
  );
}
