import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard/DashboardView";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Resumen Ejecutivo Routix...
        </div>
      }
    >
      <DashboardView />
    </Suspense>
  );
}
