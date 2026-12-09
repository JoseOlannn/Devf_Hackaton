import Link from "next/link";
import { ArrowRight, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function HandoffPlaceholderPage() {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-traxion-emerald">
          <Send className="h-5 w-5" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold uppercase">Fase 5</span>
        </div>
        <CardTitle className="text-xl">
          Módulo 5 · Handoff Digital TRAXI y Ficha Técnica PDF
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-traxion-muted">
        <p>
          El visor de paquete JSON OpenAPI, el candado{" "}
          <code className="font-mono text-traxion-navy">RN-06</code> hacia Traxi Business /
          Traxi Audit y la exportación de Ficha Técnica PDF se habilitarán en la{" "}
          <strong>Fase 5</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-traxion-navy px-4 py-2 text-xs font-semibold text-white hover:bg-traxion-navy-light"
          >
            Ver Rutas Listas en Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
