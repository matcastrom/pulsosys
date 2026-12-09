import Link from "next/link";

const plannedFeatures = [
  "Registro e inicio de sesión",
  "Servicios y comprobaciones HTTP",
  "Historial de incidentes",
  "Exportación de informes",
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 sm:px-10">
      <header className="flex items-center justify-between border-b border-slate-200 pb-6">
        <Link className="text-xl font-bold tracking-tight text-slate-950" href="/">
          Pulso<span className="text-blue-600">Sys</span>
        </Link>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">
          Prototipo inicial
        </span>
      </header>

      <section className="flex flex-1 flex-col justify-center py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">
          Monitorización para SysAdmins
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
          El estado de tus servicios, de un vistazo.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          PulsoSys permitirá comprobar endpoints, registrar caídas y consultar
          informes técnicos. Esta primera pantalla es solo el esqueleto visual:
          todavía no se conecta a una base de datos ni ejecuta comprobaciones.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plannedFeatures.map((feature, index) => (
            <div
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              key={feature}
            >
              <span className="text-sm font-semibold text-blue-700">
                0{index + 1}
              </span>
              <p className="mt-3 font-medium text-slate-900">{feature}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-slate-500">
          Siguiente paso: conectar PostgreSQL y la autenticación con Supabase.
        </p>
      </section>

      <footer className="border-t border-slate-200 pt-5 text-sm text-slate-500">
        Proyecto académico · Administración de sistemas
      </footer>
    </main>
  );
}
