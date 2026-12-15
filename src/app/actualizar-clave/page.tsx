"use client";

import { useActionState } from "react";
import { updatePassword } from "./actions";

const input =
  "mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900";

export default function ActualizarClave() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <form action={action} className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-zinc-900">Crea tu contraseña</h1>
        <label className="block text-sm text-zinc-700">
          Nueva contraseña
          <input name="password" type="password" required autoComplete="new-password" className={input} />
        </label>
        <label className="block text-sm text-zinc-700">
          Repítela
          <input name="confirm" type="password" required autoComplete="new-password" className={input} />
        </label>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white disabled:opacity-50">
          {pending ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </main>
  );
}
