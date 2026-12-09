import Link from "next/link";
import { Activity, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function FleetPredictPlaceholderPage() {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-traxion-emerald">
          <Activity className="h-5 w-5" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold uppercase">Fase 4</span>
        </div>
        <CardTitle className="text-xl">
          Módulo 3 · Consola FleetPredict (XGBoost + SHAP)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-traxion-muted">
        <p>
          La consola interactiva para carga CSV/JSON de telemetría OBD-II SAE J2012,
          gráficas de contribución SHAP y validador Unidad-Ruta{" "}
          <code className="font-mono text-traxion-navy">RN-02</code> se habilitará en la{" "}
          <strong>Fase 4</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-traxion-navy px-4 py-2 text-xs font-semibold text-white hover:bg-traxion-navy-light"
          >
            Volver al Dashboard Ejecutivo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
