import { Suspense } from "react";
import { HandoffModuleView } from "@/components/module5/HandoffModuleView";

export default function HandoffPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Módulo 5 · Handoff Digital TRAXI...
        </div>
      }
    >
      <HandoffModuleView />
    </Suspense>
  );
}
