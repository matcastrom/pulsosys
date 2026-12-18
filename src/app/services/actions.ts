"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  ServiceCheckItem,
  ServiceItem,
} from "@/lib/supabase/database.types";
import {
  recordServiceCheck,
  type RecordServiceCheckResult,
} from "@/lib/monitoring/record-service-check";

type CreateServiceResult =
  | { service: ServiceItem }
  | { error: string };

type DeleteServiceResult = { deleted: true } | { error: string };
type SetMonitoringResult =
  | { monitoringEnabled: boolean }
  | { error: string };
type CheckServiceResult =
  | { service: ServiceItem; check: ServiceCheckItem }
  | { error: string };

export async function createService(
  name: string,
  url: string,
): Promise<CreateServiceResult> {
  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedUrl = typeof url === "string" ? url.trim() : "";

  if (!trimmedName || trimmedName.length > 100) {
    return { error: "El nombre debe tener entre 1 y 100 caracteres." };
  }

  if (!trimmedUrl || trimmedUrl.length > 2048) {
    return { error: "Introduce una URL válida de hasta 2048 caracteres." };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    return { error: "Introduce una URL válida que empiece por http:// o https://." };
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return { error: "La URL debe usar el protocolo http:// o https://." };
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    console.error("No se pudo verificar la sesión al guardar un servicio:", authError.message);
    return { error: "No se pudo verificar tu sesión. Inicia sesión de nuevo." };
  }

  const ownerId = authData?.claims?.sub;
  if (typeof ownerId !== "string") {
    return { error: "Inicia sesión para guardar servicios." };
  }

  const { data, error } = await supabase
    .from("services")
    .insert({
      owner_id: ownerId,
      name: trimmedName,
      url: parsedUrl.toString(),
    })
    .select(
      "id, name, url, last_checked_at, last_is_up, last_latency_ms, last_status_code, monitoring_enabled",
    )
    .single();

  if (error) {
    console.error("No se pudo guardar el servicio en Supabase:", error.message);
    return { error: "No se pudo guardar el servicio. Inténtalo de nuevo." };
  }

  revalidatePath("/");
  return { service: data };
}

export async function checkService(
  serviceId: string,
): Promise<CheckServiceResult> {
  if (
    typeof serviceId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      serviceId,
    )
  ) {
    return { error: "El servicio seleccionado no es válido." };
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    console.error("No se pudo verificar la sesión para comprobar el servicio:", authError.message);
    return { error: "No se pudo verificar tu sesión. Inicia sesión de nuevo." };
  }

  const ownerId = authData?.claims?.sub;
  if (typeof ownerId !== "string") {
    return { error: "Inicia sesión para comprobar servicios." };
  }

  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id, owner_id, name, url, last_checked_at")
    .eq("id", serviceId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (serviceError) {
    console.error("No se pudo cargar el servicio para comprobarlo:", serviceError.message);
    return { error: "No se pudo cargar el servicio. Inténtalo de nuevo." };
  }

  if (!service) {
    return { error: "No se encontró el servicio en tu cuenta." };
  }

  if (service.last_checked_at) {
    const elapsedMs = Date.now() - Date.parse(service.last_checked_at);
    if (Number.isFinite(elapsedMs) && elapsedMs < 30_000) {
      return { error: "Espera 30 segundos antes de volver a comprobar este servicio." };
    }
  }

  const result: RecordServiceCheckResult = await recordServiceCheck(
    supabase,
    service,
  );
  if ("error" in result) {
    return { error: result.error };
  }

  revalidatePath("/");
  return result;
}

export async function deleteService(
  serviceId: string,
): Promise<DeleteServiceResult> {
  if (
    typeof serviceId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      serviceId,
    )
  ) {
    return { error: "El servicio seleccionado no es válido." };
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    console.error("No se pudo verificar la sesión para eliminar el servicio:", authError.message);
    return { error: "No se pudo verificar tu sesión. Inicia sesión de nuevo." };
  }

  const ownerId = authData?.claims?.sub;
  if (typeof ownerId !== "string") {
    return { error: "Inicia sesión para eliminar servicios." };
  }

  const { data, error } = await supabase
    .from("services")
    .delete()
    .eq("id", serviceId)
    .eq("owner_id", ownerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("No se pudo eliminar el servicio de Supabase:", error.message);
    return { error: "No se pudo eliminar el servicio. Inténtalo de nuevo." };
  }

  if (!data) {
    return { error: "No se encontró el servicio en tu cuenta." };
  }

  revalidatePath("/");
  return { deleted: true };
}

export async function setServiceMonitoring(
  serviceId: string,
  enabled: boolean,
): Promise<SetMonitoringResult> {
  if (
    typeof serviceId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      serviceId,
    ) ||
    typeof enabled !== "boolean"
  ) {
    return { error: "La configuración seleccionada no es válida." };
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  if (authError) {
    console.error("No se pudo verificar la sesión para configurar la monitorización:", authError.message);
    return { error: "No se pudo verificar tu sesión. Inicia sesión de nuevo." };
  }

  const ownerId = authData?.claims?.sub;
  if (typeof ownerId !== "string") {
    return { error: "Inicia sesión para cambiar la monitorización." };
  }

  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id, monitoring_enabled")
    .eq("id", serviceId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (serviceError) {
    console.error("No se pudo cargar el servicio para configurar la monitorización:", serviceError.message);
    return { error: "No se pudo actualizar la configuración del servicio." };
  }

  if (!service) {
    return { error: "No se encontró el servicio en tu cuenta." };
  }

  if (service.monitoring_enabled === enabled) {
    return { monitoringEnabled: enabled };
  }

  if (enabled) {
    const { count, error: countError } = await supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", ownerId)
      .eq("monitoring_enabled", true);

    if (countError) {
      console.error("No se pudo comprobar el límite de servicios monitorizados:", countError.message);
      return { error: "No se pudo activar la monitorización. Inténtalo de nuevo." };
    }

    if ((count ?? 0) >= 10) {
      return { error: "Puedes activar la monitorización automática en un máximo de 10 servicios." };
    }
  }

  const { data, error } = await supabase
    .from("services")
    .update({ monitoring_enabled: enabled })
    .eq("id", serviceId)
    .eq("owner_id", ownerId)
    .select("monitoring_enabled")
    .single();

  if (error) {
    console.error("No se pudo cambiar la monitorización del servicio:", error.message);
    return { error: "No se pudo actualizar la configuración del servicio." };
  }

  revalidatePath("/");
  return { monitoringEnabled: data.monitoring_enabled };
}
