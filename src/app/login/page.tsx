import { Suspense } from "react";
import { signIn, signUp } from "./actions";

const errorMessages: Record<string, string> = {
  auth: "No se pudo verificar la sesión. Inténtalo de nuevo.",
  confirmation: "El enlace de confirmación no es válido o ha caducado.",
  credentials: "El correo o la contraseña no son correctos.",
  invalid: "Introduce un correo válido y una contraseña de al menos 8 caracteres.",
  signout: "No se pudo cerrar la sesión. Vuelve a intentarlo.",
  signup: "No se pudo crear la cuenta. Comprueba los datos e inténtalo de nuevo.",
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string; message?: string }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
          Cargando…
        </main>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const errorMessage =
    params.error && errorMessages[params.error]
      ? errorMessages[params.error]
      : null;
  const statusMessage =
    params.message === "check-email"
      ? "Revisa tu correo y confirma la cuenta antes de iniciar sesión."
      : params.message === "signed-out"
        ? "Has cerrado sesión."
        : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
      <div className="w-full max-w-5xl">
        <header className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400 font-bold text-slate-950">
            P
          </div>
          <h1 className="mt-4 text-3xl font-semibold">Bienvenido a pulsosys</h1>
          <p className="mt-2 text-slate-400">
            Inicia sesión o crea una cuenta para gestionar tus servicios.
          </p>
        </header>

        {errorMessage && (
          <p
            role="alert"
            className="mb-5 rounded-lg border border-rose-900 bg-rose-950/50 p-3 text-center text-sm text-rose-300"
          >
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p
            role="status"
            className="mb-5 rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-center text-sm text-emerald-300"
          >
            {statusMessage}
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">Iniciar sesión</h2>
            <form action={signIn} className="mt-5 space-y-4">
              <label className="block text-sm text-slate-300">
                Correo electrónico
                <input
                  autoComplete="email"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                  name="email"
                  required
                  type="email"
                />
              </label>
              <label className="block text-sm text-slate-300">
                Contraseña
                <input
                  autoComplete="current-password"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                  minLength={8}
                  name="password"
                  required
                  type="password"
                />
              </label>
              <button
                className="w-full rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300"
                type="submit"
              >
                Entrar
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold">Crear cuenta</h2>
            <form action={signUp} className="mt-5 space-y-4">
              <label className="block text-sm text-slate-300">
                Correo electrónico
                <input
                  autoComplete="email"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                  name="email"
                  required
                  type="email"
                />
              </label>
              <label className="block text-sm text-slate-300">
                Contraseña (mínimo 8 caracteres)
                <input
                  autoComplete="new-password"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
                  minLength={8}
                  name="password"
                  required
                  type="password"
                />
              </label>
              <button
                className="w-full rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-800"
                type="submit"
              >
                Registrarme
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
