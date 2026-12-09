import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TrianguloPlaceholderPage() {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-traxion-emerald">
          <TriangleAlert className="h-5 w-5" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold uppercase">Fase 4</span>
        </div>
        <CardTitle className="text-xl">
          Módulo 2 · Motor del Triángulo No Negociable
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-traxion-muted">
        <p>
          La interfaz interactiva de evaluación ponderada, gráfica radar de los 3 ejes,
          alertas de veto <code className="font-mono text-traxion-navy">RN-01</code> y
          borradores offline (<code className="font-mono">localStorage / IndexedDB</code>)
          se habilitará en la <strong>Fase 4</strong>.
        </p>
        <p>
          El motor backend (<code className="font-mono">POST /api/v1/routes/&#123;id&#125;/evaluate-triangle</code>)
          ya está activo y alimentando el Dashboard Ejecutivo y el Módulo 1.
        </p>
        <div className="pt-2">
          <Link
            href="/rutas"
            className="inline-flex items-center gap-2 rounded-lg bg-traxion-emerald px-4 py-2 text-xs font-semibold text-white hover:bg-[#00553A]"
          >
            Ir a Módulo 1 · Rutas y Mapa GIS
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
