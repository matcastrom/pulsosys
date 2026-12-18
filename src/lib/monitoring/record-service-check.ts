import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  ServiceCheckItem,
  ServiceItem,
} from "@/lib/supabase/database.types";
import { checkPublicUrl } from "./check-url";

type CheckTarget = Pick<
  Database["public"]["Tables"]["services"]["Row"],
  "id" | "owner_id" | "url"
>;

export type RecordServiceCheckResult =
  | { service: ServiceItem; check: ServiceCheckItem }
  | { error: string; disableMonitoring: boolean };

export async function recordServiceCheck(
  supabase: SupabaseClient<Database>,
  service: CheckTarget,
): Promise<RecordServiceCheckResult> {
  const check = await checkPublicUrl(service.url);
  if ("error" in check) {
    return { error: check.error, disableMonitoring: true };
  }

  const checkedAt = new Date().toISOString();
  const { data: historyItem, error: historyError } = await supabase
    .from("service_checks")
    .insert({
      service_id: service.id,
      owner_id: service.owner_id,
      status_code: check.result.statusCode,
      latency_ms: check.result.latencyMs,
      is_up: check.result.isUp,
      checked_at: checkedAt,
    })
    .select(
      "id, service_id, owner_id, status_code, latency_ms, is_up, checked_at",
    )
    .single();

  if (historyError) {
    console.error("No se pudo guardar el historial de comprobaciones:", historyError.message);
    return {
      error: "No se pudo guardar el historial. Inténtalo de nuevo.",
      disableMonitoring: false,
    };
  }

  const { data, error } = await supabase
    .from("services")
    .update({
      last_checked_at: checkedAt,
      last_is_up: check.result.isUp,
      last_latency_ms: check.result.latencyMs,
      last_status_code: check.result.statusCode,
    })
    .eq("id", service.id)
    .eq("owner_id", service.owner_id)
    .select(
      "id, name, url, last_checked_at, last_is_up, last_latency_ms, last_status_code, monitoring_enabled",
    )
    .single();

  if (error) {
    console.error("No se pudo guardar el resultado de comprobación:", error.message);
    return {
      error:
        "La comprobación quedó en el historial, pero no se pudo actualizar el estado del servicio.",
      disableMonitoring: false,
    };
  }

  return { service: data, check: historyItem };
}
