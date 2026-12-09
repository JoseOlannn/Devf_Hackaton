import { Suspense } from "react";
import { GovernanceModuleView } from "@/components/module4/GovernanceModuleView";

export default function GobernanzaPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Módulo 4 · Gobernanza y Comparador...
        </div>
      }
    >
      <GovernanceModuleView />
    </Suspense>
  );
}
