import Link from "next/link";
import { ArrowRight, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function GobernanzaPlaceholderPage() {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-traxion-emerald">
          <Scale className="h-5 w-5" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold uppercase">Fase 5</span>
        </div>
        <CardTitle className="text-xl">
          Módulo 4 · Aprobación Colegiada, Comparador y Bitácora Inmutable
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-traxion-muted">
        <p>
          El comparador multicriterio de hasta 4 rutas, el modal de dictamen obligatorio (
          <code className="font-mono text-traxion-navy">RN-03</code>) y la línea de tiempo
          inmutable se habilitarán en la <strong>Fase 5</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/rutas"
            className="inline-flex items-center gap-2 rounded-lg bg-traxion-navy px-4 py-2 text-xs font-semibold text-white hover:bg-traxion-navy-light"
          >
            Explorar Rutas en Módulo 1
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
