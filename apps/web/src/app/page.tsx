import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard/DashboardView";

export default function HomePage() {
  return (
    <Suspense fallback={<div>Cargando...</div>}>
      <DashboardView />
    </Suspense>
  );
}