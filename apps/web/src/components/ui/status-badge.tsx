import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { EstatusFlujo, NivelRiesgo, Semaforo } from "@/types/api";
import { Badge } from "./badge";

export function SemaphoreBadge({
  semaforo,
  hasVeto = false,
}: {
  semaforo: Semaforo | null | undefined;
  hasVeto?: boolean;
}) {
  if (hasVeto || semaforo === "Rojo") {
    return (
      <Badge variant="danger" aria-label="Semaforo Rojo: No Viable">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {hasVeto ? "Rojo · Veto RN-01" : "Rojo · No Viable"}
      </Badge>
    );
  }
  if (semaforo === "Amarillo") {
    return (
      <Badge variant="warning" aria-label="Semaforo Amarillo: Condicionada">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Amarillo · Condicionada
      </Badge>
    );
  }
  if (semaforo === "Verde") {
    return (
      <Badge variant="success" aria-label="Semaforo Verde: Viable">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Verde · Viable
      </Badge>
    );
  }
  return (
    <Badge variant="neutral">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Sin evaluar
    </Badge>
  );
}

export function FlowStatusBadge({ status }: { status: EstatusFlujo }) {
  switch (status) {
    case "Aprobada":
      return (
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Aprobada
        </Badge>
      );
    case "Condicionada":
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Condicionada
        </Badge>
      );
    case "Rechazada":
      return (
        <Badge variant="danger">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Rechazada
        </Badge>
      );
    case "Requiere Revalidacion":
      return (
        <Badge variant="signal">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Requiere Revalidación
        </Badge>
      );
    case "En Revision":
      return (
        <Badge variant="navy">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          En Revisión
        </Badge>
      );
    default:
      return (
        <Badge variant="neutral">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          En Evaluación
        </Badge>
      );
  }
}

export function RiskBadge({ risk }: { risk: NivelRiesgo | null | undefined }) {
  if (!risk) {
    return <Badge variant="neutral">Sin unidad</Badge>;
  }
  if (risk === "Critico" || risk === "Alto") {
    return (
      <Badge variant="danger">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        Riesgo {risk}
      </Badge>
    );
  }
  if (risk === "Medio") {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Riesgo Medio
      </Badge>
    );
  }
  return (
    <Badge variant="success">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      Riesgo Bajo
    </Badge>
  );
}
