import { Suspense } from "react";
import { FleetPredictModuleView } from "@/components/module3/FleetPredictModuleView";

export default function FleetPredictPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Módulo 3 · FleetPredict IA...
        </div>
      }
    >
      <FleetPredictModuleView />
    </Suspense>
  );
}
