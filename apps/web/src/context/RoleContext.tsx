"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { RolSistema, UserContext } from "@/types/api";

export interface RoleMeta extends UserContext {
  etiqueta: string;
  permisosResumen: string;
  badgeColor: string;
}

export const ROLE_CATALOG: RoleMeta[] = [
  {
    id_usuario: "11111111-1111-4111-8111-111111111101",
    email: "planeador@traxion.demo",
    nombre_completo: "Sofia Mendoza",
    rol: "planeador_rutas",
    etiqueta: "Planeador de Rutas",
    permisosResumen: "Alta de rutas, mapa GIS, demanda social y aliados",
    badgeColor: "bg-[#E8F4FF]/90 text-[#005BB5] border-[#0088FF]/25",
  },
  {
    id_usuario: "11111111-1111-4111-8111-111111111102",
    email: "seguridad@traxion.demo",
    nombre_completo: "Carlos Herrera",
    rol: "responsable_seguridad",
    etiqueta: "Responsable de Seguridad",
    permisosResumen: "Checklist pernocta, alerta estatal y vetos RN-01",
    badgeColor: "bg-[#FEECEF]/90 text-[#B91C1C] border-red-200/80",
  },
  {
    id_usuario: "11111111-1111-4111-8111-111111111103",
    email: "flota@traxion.demo",
    nombre_completo: "Alejandro Vega",
    rol: "gestor_flota",
    etiqueta: "Gestor de Flota",
    permisosResumen: "Telemetría OBD-II, FleetPredict IA y bloqueo RN-02",
    badgeColor: "bg-[#FFF7E6]/90 text-[#9A5B00] border-amber-200/80",
  },
  {
    id_usuario: "11111111-1111-4111-8111-111111111104",
    email: "enlace@traxion.demo",
    nombre_completo: "Mariana Torres",
    rol: "enlace_institucional",
    etiqueta: "Enlace Institucional",
    permisosResumen: "Convenios INEA/INAEBA y permisos municipales",
    badgeColor: "bg-slate-100/90 text-slate-800 border-slate-200/80",
  },
  {
    id_usuario: "11111111-1111-4111-8111-111111111105",
    email: "direccion@traxion.demo",
    nombre_completo: "Roberto Salinas",
    rol: "direccion_comite",
    etiqueta: "Dirección / Comité Aprobador",
    permisosResumen: "Dictamen colegiado RN-03, comparador y Handoff TRAXI",
    badgeColor: "bg-[#E6FAF2]/90 text-[#006B47] border-emerald-200/80",
  },
];

interface RoleContextValue {
  activeRole: RolSistema;
  currentUser: RoleMeta;
  setActiveRole: (role: RolSistema) => void;
  hasRole: (...allowed: RolSistema[]) => boolean;
}

const RoleContext = createContext<RoleContextValue | null>(null);
const STORAGE_KEY = "traxi_active_demo_role";

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRoleState] = useState<RolSistema>("planeador_rutas");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as RolSistema | null;
      if (saved && ROLE_CATALOG.some((r) => r.rol === saved)) {
        setActiveRoleState(saved);
      }
    } catch {
      // Ignore storage access failures in restricted browsers
    }
  }, []);

  const setActiveRole = (role: RolSistema) => {
    setActiveRoleState(role);
    try {
      window.localStorage.setItem(STORAGE_KEY, role);
    } catch {
      // Ignore
    }
  };

  const currentUser =
    ROLE_CATALOG.find((r) => r.rol === activeRole) ?? ROLE_CATALOG[0];

  const hasRole = (...allowed: RolSistema[]) => allowed.includes(activeRole);

  return (
    <RoleContext.Provider
      value={{ activeRole, currentUser, setActiveRole, hasRole }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    throw new Error("useRole debe usarse dentro de RoleProvider");
  }
  return ctx;
}
