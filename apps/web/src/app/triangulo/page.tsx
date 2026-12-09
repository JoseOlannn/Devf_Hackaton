import { Suspense } from "react";
import { TriangleModuleView } from "@/components/module2/TriangleModuleView";

export default function TrianguloPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-traxion-border bg-white p-8 text-center text-xs text-traxion-muted">
          Cargando Módulo 2 · Triángulo No Negociable...
        </div>
      }
    >
      <TriangleModuleView />
    </Suspense>
  );
}
