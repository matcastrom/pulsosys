"use client";

import { useState } from "react";
import { signOut } from "./login/actions";
import {
  checkService,
  createService,
  deleteService,
  setServiceMonitoring,
} from "./services/actions";
import type {
  ServiceCheckItem,
  ServiceItem,
} from "@/lib/supabase/database.types";

type Service = ServiceItem & {
  status: string;
  statusClass: string;
  latency: string;
  checked: string;
};

function toDisplayService(service: ServiceItem): Service {
  const status =
    service.last_is_up === null
      ? "Pendiente"
      : service.last_is_up
        ? "Operativo"
        : "Incidencia";

  return {
    ...service,
    status,
    statusClass:
      status === "Operativo"
        ? "text-emerald-400"
        : status === "Incidencia"
          ? "text-rose-400"
          : "text-slate-400",
    latency:
      service.last_latency_ms === null
        ? service.last_checked_at
          ? "Sin respuesta"
          : "—"
        : `${service.last_latency_ms} ms`,
    checked: service.last_checked_at
      ? `Comprobado ${new Date(service.last_checked_at).toLocaleString("es-ES", { timeZone: "UTC" })} UTC`
      : "Sin comprobar",
  };
}

export default function Dashboard({
  services: initialServices,
  recentChecks: initialChecks,
  loadError,
  historyError,
}: {
  services: ServiceItem[];
  recentChecks: (ServiceCheckItem & { serviceName: string })[];
  loadError?: string;
  historyError?: string;
}) {
  const [services, setServices] = useState(() =>
    initialServices.map(toDisplayService),
  );
  const [recentChecks, setRecentChecks] = useState(initialChecks);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [checkingServiceId, setCheckingServiceId] = useState<string | null>(null);
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null);
  const [monitoringServiceId, setMonitoringServiceId] = useState<string | null>(null);
  const [serviceActionError, setServiceActionError] = useState("");

  function closeForm() {
    setIsFormOpen(false);
    setName("");
    setUrl("");
    setFormError("");
  }

  async function addService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();

    if (!trimmedName) {
      setFormError("El nombre del servicio no puede estar vacío.");
      return;
    }

    try {
      const parsedUrl = new URL(trimmedUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw new Error("Protocolo no válido");
      }
    } catch {
      setFormError("Introduce una URL válida que empiece por http:// o https://.");
      return;
    }

    setIsSaving(true);
    try {
      const result = await createService(trimmedName, trimmedUrl);
      if ("error" in result) {
        setFormError(result.error);
        return;
      }

      setServices((currentServices) => [
        toDisplayService(result.service),
        ...currentServices,
      ]);
      closeForm();
    } finally {
      setIsSaving(false);
    }
  }

  async function checkServiceNow(serviceId: string) {
    setCheckingServiceId(serviceId);
    setServiceActionError("");

    try {
      const result = await checkService(serviceId);
      if ("error" in result) {
        setServiceActionError(result.error);
        return;
      }

      setServices((currentServices) =>
        currentServices.map((service) =>
          service.id === serviceId ? toDisplayService(result.service) : service,
        ),
      );
      setRecentChecks((currentChecks) =>
        [
          { ...result.check, serviceName: result.service.name },
          ...currentChecks,
        ].slice(0, 10),
      );
    } finally {
      setCheckingServiceId(null);
    }
  }

  async function changeServiceMonitoring(service: Service) {
    const enabled = !service.monitoring_enabled;
    if (
      enabled &&
      !window.confirm(
        "Confirma que tienes autorización para monitorizar este dominio cada 15 minutos.",
      )
    ) {
      return;
    }

    setMonitoringServiceId(service.id);
    setServiceActionError("");

    try {
      const result = await setServiceMonitoring(service.id, enabled);
      if ("error" in result) {
        setServiceActionError(result.error);
        return;
      }

      setServices((currentServices) =>
        currentServices.map((currentService) =>
          currentService.id === service.id
            ? toDisplayService({
                ...currentService,
                monitoring_enabled: result.monitoringEnabled,
              })
            : currentService,
        ),
      );
    } finally {
      setMonitoringServiceId(null);
    }
  }

  async function removeService(serviceId: string, serviceName: string) {
    if (!window.confirm(`¿Seguro que quieres eliminar «${serviceName}»?`)) {
      return;
    }

    setDeletingServiceId(serviceId);
    setServiceActionError("");

    try {
      const result = await deleteService(serviceId);
      if ("error" in result) {
        setServiceActionError(result.error);
        return;
      }

      setServices((currentServices) =>
        currentServices.filter((service) => service.id !== serviceId),
      );
      setRecentChecks((currentChecks) =>
        currentChecks.filter((check) => check.service_id !== serviceId),
      );
    } finally {
      setDeletingServiceId(null);
    }
  }

  const operationalCount = services.filter((service) => service.status === "Operativo").length;
  const incidentCount = services.filter((service) => service.status === "Incidencia").length;
  const overallStatus =
    incidentCount > 0
      ? "Hay servicios con incidencias"
      : services.length > 0 && operationalCount === services.length
        ? "Todos responden"
        : services.length === 0
          ? "Añade un servicio"
          : "Comprobaciones pendientes";

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <aside className="hidden w-64 shrink-0 border-r border-slate-800 p-6 md:block">
          <div className="mb-10 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400 font-bold text-slate-950">
              P
            </div>
            <div>
              <p className="text-lg font-semibold">pulsosys</p>
              <p className="text-xs text-slate-400">Monitorización</p>
            </div>
          </div>

          <nav className="space-y-2" aria-label="Navegación principal">
            <a
              href="#resumen"
              className="block rounded-lg bg-slate-800 px-4 py-3 text-sm font-medium text-white"
            >
              Resumen
            </a>
            <a
              href="#servicios"
              className="block rounded-lg px-4 py-3 text-sm text-slate-400 hover:bg-slate-900 hover:text-white"
            >
              Servicios
            </a>
            <a
              href="#actividad"
              className="block rounded-lg px-4 py-3 text-sm text-slate-400 hover:bg-slate-900 hover:text-white"
            >
              Historial
            </a>
          </nav>

          <div className="mt-10 rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-sm font-medium">Estado general</p>
            <p
              className={`mt-2 text-sm ${incidentCount > 0 ? "text-rose-400" : operationalCount > 0 && operationalCount === services.length ? "text-emerald-400" : "text-slate-400"}`}
            >
              ● {overallStatus}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {services.some((service) => service.monitoring_enabled)
                ? "Revisión automática cada 15 minutos"
                : "Solo comprobación manual"}
            </p>
          </div>
        </aside>

        <section className="min-w-0 flex-1 p-6 md:p-10">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-400">Panel de control</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                Resumen de servicios
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300"
            >
              + Añadir servicio
            </button>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
              >
                Cerrar sesión
              </button>
            </form>
          </header>

          {isFormOpen && (
            <form
              onSubmit={addService}
              className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <h2 className="text-lg font-semibold">Añadir servicio</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm text-slate-300">
                  Nombre
                  <input
                    autoFocus
                    required
                    value={name}
                    maxLength={100}
                    onChange={(event) => {
                      setName(event.target.value);
                      setFormError("");
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                    placeholder="Mi servicio"
                  />
                </label>
                <label className="text-sm text-slate-300">
                  URL
                  <input
                    required
                    inputMode="url"
                    value={url}
                    maxLength={2048}
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setFormError("");
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                    placeholder="https://ejemplo.com"
                  />
                </label>
              </div>
              {formError && (
                <p role="alert" className="mt-3 text-sm text-rose-400">
                  {formError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          )}

          <div id="resumen" className="grid gap-4 sm:grid-cols-3">
            <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Servicios configurados</p>
              <p className="mt-3 text-3xl font-semibold">{services.length}</p>
            </article>
            <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Operativos</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-400">{operationalCount}</p>
            </article>
            <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Con incidencias</p>
              <p className="mt-3 text-3xl font-semibold text-rose-400">{incidentCount}</p>
            </article>
          </div>

          <section id="servicios" className="mt-10">
            <div className="mb-4">
              <h2 className="text-xl font-semibold">Tus servicios</h2>
              <p className="mt-1 text-sm text-slate-400">
                Activa la revisión automática solo para servicios que tengas permiso para monitorizar.
              </p>
            </div>

            {serviceActionError && (
              <p role="alert" className="mb-4 text-sm text-rose-400">
                {serviceActionError}
              </p>
            )}

            {loadError ? (
              <p role="alert" className="mb-4 text-sm text-rose-400">
                {loadError}
              </p>
            ) : services.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">
                Aún no tienes servicios guardados. Pulsa «Añadir servicio» para
                crear el primero.
              </p>
            ) : (
              <div className="space-y-3">
                {services.map((service) => (
                  <article
                    key={service.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
                  >
                    <div>
                      <h3 className="font-medium">{service.name}</h3>
                      <p className="mt-1 text-sm text-slate-400">{service.url}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm">
                      <span className={service.statusClass}>● {service.status}</span>
                      <span className="text-slate-400">
                        {service.monitoring_enabled
                          ? "Automática cada 15 min"
                          : "Solo manual"}
                      </span>
                      {service.last_status_code !== null && (
                        <span className="text-slate-300">
                          HTTP {service.last_status_code}
                        </span>
                      )}
                      <span className="text-slate-300">{service.latency}</span>
                      <span className="text-slate-500">{service.checked}</span>
                      <button
                        type="button"
                        disabled={
                          checkingServiceId !== null ||
                          deletingServiceId !== null ||
                          monitoringServiceId !== null
                        }
                        onClick={() => checkServiceNow(service.id)}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {checkingServiceId === service.id
                          ? "Comprobando…"
                          : "Comprobar ahora"}
                      </button>
                      <button
                        type="button"
                        disabled={
                          checkingServiceId !== null ||
                          deletingServiceId !== null ||
                          monitoringServiceId !== null
                        }
                        onClick={() => removeService(service.id, service.name)}
                        className="rounded-lg border border-rose-900 px-3 py-2 text-xs text-rose-300 hover:bg-rose-950 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {deletingServiceId === service.id
                          ? "Eliminando…"
                          : "Eliminar"}
                      </button>
                      <button
                        type="button"
                        disabled={
                          checkingServiceId !== null ||
                          deletingServiceId !== null ||
                          monitoringServiceId !== null
                        }
                        onClick={() => changeServiceMonitoring(service)}
                        className="rounded-lg border border-cyan-900 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-950 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {monitoringServiceId === service.id
                          ? "Actualizando…"
                          : service.monitoring_enabled
                            ? "Pausar automática"
                            : "Activar automática"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section
            id="actividad"
            className="mt-10 rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <h2 className="font-semibold">Últimas comprobaciones</h2>
            {historyError ? (
              <p role="alert" className="mt-3 text-sm text-rose-400">
                {historyError}
              </p>
            ) : recentChecks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">
                Aún no se ha comprobado ningún servicio.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {recentChecks.map((service) => (
                  <li
                    key={service.id}
                    className="flex flex-wrap justify-between gap-2 text-sm"
                  >
                    <span>{service.serviceName}</span>
                    <span className={service.is_up ? "text-emerald-400" : "text-rose-400"}>
                      {service.is_up ? "Operativo" : "Incidencia"}
                      {service.status_code ? ` · HTTP ${service.status_code}` : " · Sin respuesta"}
                      {" · "}
                      {service.latency_ms} ms ·{" "}
                      {new Date(service.checked_at).toLocaleString("es-ES", {
                        timeZone: "UTC",
                      })}{" "}
                      UTC
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}