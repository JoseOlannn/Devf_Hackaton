import { Suspense } from "react";
import { RoutesModuleView } from "@/components/module1/RoutesModuleView";

export default function RutasPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Módulo 1 · Rutas Candidatas y Mapa GIS...
        </div>
      }
    >
      <RoutesModuleView />
    </Suspense>
  );
}
