import { timingSafeEqual } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";
import { recordServiceCheck } from "@/lib/monitoring/record-service-check";

export const maxDuration = 10;

const maxChecksPerRun = 10;
const checkIntervalMs = 15 * 60 * 1000;

function hasValidAuthorization(header: string | null, secret: string) {
  const prefix = "Bearer ";
  if (!header?.startsWith(prefix)) {
    return false;
  }

  const provided = Buffer.from(header.slice(prefix.length));
  const expected = Buffer.from(secret);
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

  if (!cronSecret || cronSecret.length < 32 || !supabaseSecretKey) {
    console.error("Falta configurar CRON_SECRET o SUPABASE_SECRET_KEY.");
    return NextResponse.json(
      { error: "El job de monitorización no está configurado." },
      { status: 500 },
    );
  }

  if (!hasValidAuthorization(request.headers.get("authorization"), cronSecret)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { url } = getSupabaseConfig();
  const supabase = createSupabaseClient<Database>(url, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  const dueBefore = new Date(Date.now() - checkIntervalMs).toISOString();
  const { data: services, error } = await supabase
    .from("services")
    .select("id, owner_id, url")
    .eq("monitoring_enabled", true)
    .or(`last_checked_at.is.null,last_checked_at.lte.${dueBefore}`)
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(maxChecksPerRun);

  if (error) {
    console.error("No se pudieron cargar servicios para el cron:", error.message);
    return NextResponse.json(
      { error: "No se pudieron cargar los servicios pendientes." },
      { status: 500 },
    );
  }

  const outcomes = await Promise.all(
    services.map(async (service) => {
      const result = await recordServiceCheck(supabase, service);
      if (!("error" in result)) {
        return "checked" as const;
      }

      console.warn(
        `Se omitió una comprobación programada (${service.id}):`,
        result.error,
      );

      if (result.disableMonitoring) {
        const { error: disableError } = await supabase
          .from("services")
          .update({ monitoring_enabled: false })
          .eq("id", service.id)
          .eq("owner_id", service.owner_id);

        if (disableError) {
          console.error(
            "No se pudo pausar la monitorización de un destino no permitido:",
            disableError.message,
          );
        }
      }

      return "skipped" as const;
    }),
  );

  return NextResponse.json({
    checked: outcomes.filter((outcome) => outcome === "checked").length,
    skipped: outcomes.filter((outcome) => outcome === "skipped").length,
  });
}
