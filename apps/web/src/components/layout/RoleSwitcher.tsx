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
    <div className="flex shrink-0 items-center gap-1.5" title={currentUser.permisosResumen}>
      <div className="hidden min-w-0 xl:block">
        <p className="max-w-[105px] truncate text-[11px] font-semibold leading-tight text-traxion-navy">
          {currentUser.nombre_completo}
        </p>
        <p className="max-w-[105px] truncate text-[9px] leading-tight text-traxion-muted">
          {currentUser.etiqueta}
        </p>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-bold",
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
        className={cn(
          "h-8 w-[128px] max-w-[38vw] rounded-lg border px-2 text-[10px] font-semibold transition-colors focus:outline-none sm:w-[145px]",
          currentUser.badgeColor
        )}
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
