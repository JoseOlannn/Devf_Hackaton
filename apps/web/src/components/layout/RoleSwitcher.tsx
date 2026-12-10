"use client";

import { ROLE_CATALOG, useRole } from "@/context/RoleContext";
import type { RolSistema } from "@/types/api";
import { cn } from "@/lib/utils";

export function RoleSwitcher() {
  const { activeRole, currentUser, setActiveRole } = useRole();
  const initials = currentUser.nombre_completo
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/80 bg-white/75 pl-1.5 pr-2.5 backdrop-blur-md shadow-glass-sm"
      title={`${currentUser.nombre_completo} · ${currentUser.permisosResumen}`}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold",
          currentUser.badgeColor
        )}
      >
        {initials}
      </span>
      <label htmlFor="rbac-role-selector" className="sr-only">
        Perfil y rol activo
      </label>
      <select
        id="rbac-role-selector"
        value={activeRole}
        onChange={(e) => setActiveRole(e.target.value as RolSistema)}
        aria-label="Selector rápido de rol RBAC"
        className="h-8 max-w-[38vw] cursor-pointer bg-transparent pr-1 text-xs font-medium text-traxion-ink focus:outline-none sm:w-[165px]"
      >
        {ROLE_CATALOG.map((item) => (
          <option key={item.rol} value={item.rol} className="bg-white text-slate-900">
            {item.etiqueta}
          </option>
        ))}
      </select>
    </div>
  );
}
