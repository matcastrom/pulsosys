import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { ServiceCheckItem } from "@/lib/supabase/database.types";
import Dashboard from "./dashboard-client";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
          Cargando pulsosys…
        </main>
      }
    >
      <AuthenticatedDashboard />
    </Suspense>
  );
}

async function AuthenticatedDashboard() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    console.error("No se pudo verificar la sesión de Supabase:", authError.message);
    redirect("/login?error=auth");
  }

  const ownerId = authData?.claims?.sub;
  if (typeof ownerId !== "string") {
    redirect("/login");
  }

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select(
      "id, name, url, last_checked_at, last_is_up, last_latency_ms, last_status_code, monitoring_enabled",
    )
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  if (servicesError) {
    console.error("No se pudieron cargar los servicios:", servicesError.message);
    return (
      <Dashboard
        services={[]}
        recentChecks={[]}
        loadError="No se pudieron cargar tus servicios. Recarga la página para intentarlo de nuevo."
      />
    );
  }

  const { data: checks, error: checksError } = await supabase
    .from("service_checks")
    .select(
      "id, service_id, owner_id, status_code, latency_ms, is_up, checked_at",
    )
    .eq("owner_id", ownerId)
    .order("checked_at", { ascending: false })
    .limit(10);

  if (checksError) {
    console.error("No se pudo cargar el historial de comprobaciones:", checksError.message);
    return (
      <Dashboard
        services={services}
        recentChecks={[]}
        historyError="No se pudo cargar el historial. Comprueba la configuración de Supabase."
      />
    );
  }

  const serviceNames = new Map(
    services.map((service) => [service.id, service.name]),
  );
  const recentChecks: (ServiceCheckItem & { serviceName: string })[] =
    checks.map((check) => ({
      ...check,
      serviceName: serviceNames.get(check.service_id) ?? "Servicio",
    }));

  return <Dashboard services={services} recentChecks={recentChecks} />;
}
